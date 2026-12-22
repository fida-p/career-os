-- Archive v2 includes the additive workspace records; v1 remains recoverable.
begin;
create function careeros_private.backup_tables_v1() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'public.profiles','public.goals','public.study_capacity_plans','public.daily_availability',
    'public.roadmaps','public.roadmap_versions','public.topics','public.learning_objectives',
    'public.roadmap_stages','public.roadmap_phases','public.roadmap_modules',
    'public.roadmap_topics','public.roadmap_objectives','public.topic_prerequisites',
    'public.roadmap_enrollments','public.roadmap_status_events','careeros_private.roadmap_import_receipts',
    'public.course_providers','public.courses','public.course_versions','public.course_activities',
    'public.course_mappings','public.course_reports','public.course_subscriptions','public.course_opportunities',
    'public.study_tasks','public.study_task_history','public.study_sessions','public.study_notes',
    'public.review_items','public.review_attempts','public.course_completions'
  ];
$$;
revoke all on function careeros_private.backup_tables_v1() from public,anon,authenticated,service_role;

create or replace function careeros_private.backup_tables() returns text[]
language sql immutable set search_path = '' as $$
  select careeros_private.backup_tables_v1() || array[
    'public.assessment_questions',
    'careeros_private.assessment_solutions',
    'public.assessment_attempts',
    'public.assessment_evaluations',
    'public.competency_events',
    'public.learning_mistakes',
    'public.mistake_updates',
    'public.portfolio_projects',
    'public.project_updates',
    'public.job_applications',
    'public.application_updates',
    'public.interview_records',
    'public.period_reviews'
  ];
$$;
revoke all on function careeros_private.backup_tables() from public,anon,authenticated,service_role;

-- STABLE uses one statement snapshot for the entire archive. Return text so
-- the browser never rounds or rewrites database numbers before downloading.
create or replace function public.export_workspace() returns text
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare
  uid uuid := auth.uid();
  relation text;
  records jsonb;
  tables jsonb := '{}';
  payload jsonb;
  signing_key bytea;
  archive text;
begin
  if uid is null or not careeros_private.is_owner() or
     not exists(select 1 from public.profiles where user_id=uid) then
    raise exception 'Owner profile required' using errcode='42501';
  end if;
  select secret into strict signing_key from careeros_private.backup_keys where purpose='sign';
  foreach relation in array careeros_private.backup_tables() loop
    execute format('select coalesce(jsonb_agg(r),''[]''::jsonb) from %s r where user_id=$1',relation)
      into records using uid;
    tables := tables || jsonb_build_object(relation,records);
  end loop;
  payload := jsonb_build_object('format','CareerOS','version',2,'owner',uid,
    'exported_at',statement_timestamp(),'tables',tables);
  archive := jsonb_build_object('payload',payload,
    'mac',encode(extensions.hmac(convert_to(payload::text,'UTF8'),signing_key,'sha256'),'hex'))::text;
  if octet_length(archive) > 16777216 then
    raise exception 'Archive exceeds size limit' using errcode='54000';
  end if;
  return archive;
end; $$;

create or replace function public.restore_workspace(p_archive text, p_confirm boolean default false) returns jsonb
language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  uid uuid := auth.uid();
  relation text;
  relations constant text[] := careeros_private.backup_tables();
  archive_relations text[];
  envelope jsonb;
  payload jsonb;
  tables jsonb;
  records jsonb;
  counts jsonb := '{}';
  authorized boolean;
  occupied boolean;
  ready boolean;
  published jsonb;
  summary jsonb;
begin
  if uid is null or not careeros_private.is_owner() or
     not exists(select 1 from public.profiles where user_id=uid) then
    raise exception 'Owner profile required' using errcode='42501';
  end if;
  if p_confirm is null or p_archive is null or octet_length(p_archive)>16777216 then
    raise exception 'Invalid recovery parameters' using errcode='22023';
  end if;
  envelope := p_archive::jsonb;
  payload := envelope->'payload';
  tables := payload->'tables';
  archive_relations := case payload->'version'
    when '1'::jsonb then careeros_private.backup_tables_v1()
    when '2'::jsonb then relations
    else null end;
  if jsonb_typeof(envelope) is distinct from 'object' or envelope - 'payload' - 'mac' <> '{}'::jsonb
     or jsonb_typeof(envelope->'mac') is distinct from 'string' or envelope->>'mac' !~ '^[0-9a-f]{64}$'
     or payload->>'format' is distinct from 'CareerOS' or archive_relations is null
     or jsonb_typeof(tables) is distinct from 'object' or tables - archive_relations <> '{}'::jsonb
     or not (tables ?& archive_relations) or jsonb_array_length(tables->'public.profiles') <> 1 then
    raise exception 'Incompatible archive' using errcode='22023';
  end if;

  -- Local signature verification is useful even on a populated source. A
  -- restore needs an administrator-provisioned, unconsumed key on the target.
  if p_confirm then
    perform 1 from careeros_private.backup_keys where purpose='recover' for update nowait;
  end if;
  select bool_or(purpose='recover' and not consumed) into authorized
  from careeros_private.backup_keys
  where sha256(extensions.hmac(convert_to(payload::text,'UTF8'),secret,'sha256'))
      = sha256(decode(envelope->>'mac','hex'));
  if authorized is null then
    raise exception 'Archive authentication failed' using errcode='22023';
  end if;
  if p_confirm and not authorized then
    raise exception 'Recovery is not enabled' using errcode='42501';
  end if;

  -- A legacy signed archive has no v2 records. Only normalize after
  -- authenticating the original payload; check emptiness of every v2 table.
  foreach relation in array relations loop
    if not (relation=any(archive_relations)) then
      tables := tables || jsonb_build_object(relation,'[]'::jsonb);
    end if;
  end loop;

  -- Preview never locks tables or writes. On apply exclude all competing
  -- readers/writers before repeating the empty workspace and owner checks.
  if p_confirm then
    execute 'lock table ' || array_to_string(relations,',') || ' in access exclusive mode nowait';
  end if;
  ready := authorized and exists (
    select 1 from public.profiles where user_id=uid and display_name is null and timezone is null
      and career_stage is null and preferences='{}'::jsonb
  );
  foreach relation in array relations loop
    records := tables->relation;
    if jsonb_typeof(records) is distinct from 'array' or exists (
      select 1 from jsonb_array_elements(records) r
      where r->>'user_id' is distinct from payload->>'owner'
    ) then
      raise exception 'Invalid archive rows' using errcode='22023';
    end if;
    counts := counts || jsonb_build_object(relation,jsonb_array_length(records));
    if ready and relation <> 'public.profiles' then
      execute format('select exists(select 1 from %s where user_id=$1)',relation) into occupied using uid;
      if occupied then ready := false; end if;
    end if;
  end loop;
  summary := jsonb_build_object('exported_at',payload->>'exported_at','counts',counts,
    'ready',ready,'restored',false,'same_owner',payload->>'owner'=uid::text);
  if not p_confirm then return summary; end if;
  if not ready then raise exception 'Target must be empty' using errcode='55000'; end if;

  -- Only authenticated snapshots can reach here. Keep FKs, checks, RLS and
  -- publication validation enabled. Suspend named write effects exclusively
  -- during replay, inside this transaction. A failure rolls back DDL too.
  alter table public.profiles disable trigger set_updated_at;
  update public.profiles p set display_name=s.display_name, timezone=s.timezone,
    career_stage=s.career_stage,preferences=s.preferences,created_at=s.created_at,updated_at=s.updated_at
    from jsonb_populate_recordset(null::public.profiles,tables->'public.profiles') s
    where p.user_id=uid;
  alter table public.profiles enable trigger set_updated_at;

  alter table public.study_tasks disable trigger record_study_task_history;
  alter table public.study_tasks disable trigger guard_course_schedule;
  alter table public.study_sessions disable trigger record_course_completion;
  foreach relation in array relations loop
    if relation = 'public.profiles' then continue; end if;
    select coalesce(jsonb_agg(r || jsonb_build_object('user_id',uid)),'[]'::jsonb) into records
      from jsonb_array_elements(tables->relation) r;
    if relation='public.study_task_history' then
      -- Task snapshots include the original row's owner. Leave free text and
      -- all other UUIDs intact when rebinding to a new Auth account.
      select coalesce(jsonb_agg(jsonb_set(r,'{snapshot,user_id}',to_jsonb(uid))),'[]'::jsonb)
        into records from jsonb_array_elements(records) r;
    elsif relation='public.roadmap_versions' then
      published := records;
      select coalesce(jsonb_agg(r || '{"status":"draft","published_at":null}'::jsonb),'[]'::jsonb)
        into records from jsonb_array_elements(records) r;
    elsif relation='public.roadmap_enrollments' and jsonb_array_length(published)>0 then
      -- Validate publication through the original guard. It stamps now(),
      -- so restore only the signed historical timestamps afterwards.
      update public.roadmap_versions v set status='published'
        from jsonb_populate_recordset(null::public.roadmap_versions,published) s
        where v.user_id=uid and v.id=s.id and s.status='published';
      alter table public.roadmap_versions disable trigger guard_roadmap_version;
      update public.roadmap_versions v set published_at=s.published_at
        from jsonb_populate_recordset(null::public.roadmap_versions,published) s
        where v.user_id=uid and v.id=s.id and s.status='published';
      alter table public.roadmap_versions enable trigger guard_roadmap_version;
    end if;
    execute format('insert into %s select * from jsonb_populate_recordset(null::%s,$1)',relation,relation)
      using records;
  end loop;
  alter table public.study_sessions enable trigger record_course_completion;
  alter table public.study_tasks enable trigger guard_course_schedule;
  alter table public.study_tasks enable trigger record_study_task_history;
  update careeros_private.backup_keys set consumed=true where purpose='recover';
  return summary || '{"ready":false,"restored":true}'::jsonb;
exception
  when data_exception or integrity_constraint_violation then
    raise exception 'Invalid or incompatible archive' using errcode='22023';
end; $$;

revoke all on function public.export_workspace(),public.restore_workspace(text,boolean)
  from public,anon,authenticated,service_role;
grant execute on function public.export_workspace(),public.restore_workspace(text,boolean) to authenticated;
commit;
