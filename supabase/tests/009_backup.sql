-- Synthetic fixtures only. Use an empty disposable database.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
set local timezone='UTC';
do $$ begin
  if exists(select 1 from careeros_private.owner_registry) or exists(select 1 from public.profiles) or
    exists(select 1 from careeros_private.backup_keys where purpose='recover') then
    raise exception 'Refusing to run in a provisioned workspace';
  end if;
end $$;
select plan(44);
insert into auth.users(id,email) values
  ('10000000-0000-4000-8000-000000000001','archive@example.invalid'),
  ('10000000-0000-4000-8000-000000000002','restore@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id) select id from auth.users
  where id in ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok($$select public.export_workspace()$$,'42501',null::text,'Anonymous export denied');
select throws_ok($$select public.restore_workspace('{}')$$,'42501',null::text,'Anonymous restore denied');
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select throws_ok($$select public.export_workspace()$$,'42501',null::text,'Other account cannot export');
select throws_ok($$select public.restore_workspace('{}',true)$$,'42501',null::text,'Other account cannot restore');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select throws_ok($$select * from careeros_private.backup_keys$$,'42501',null::text,'Owner cannot read signing key');
select throws_ok($$insert into careeros_private.backup_keys(purpose,secret) values ('recover',null)$$,'42501',null::text,'Owner cannot enable recovery');

-- Roll the source back, retaining the file in memory to emulate an independent
-- empty destination without deleting or truncating anything.
do $$
declare
  file text;
  provider uuid := gen_random_uuid();
  course uuid := gen_random_uuid();
  version uuid := gen_random_uuid();
  activity uuid := gen_random_uuid();
  task uuid := gen_random_uuid();
  lesson uuid := gen_random_uuid();
  topic uuid;
begin
  begin
    update public.profiles set timezone='UTC', preferences='{"number":12345678901234567890}'::jsonb;
    insert into public.goals(kind,title) values ('learning','Synthetic goal');
    perform public.save_study_capacity_plan(current_date,120,array[60,60,60,60,60,60,60]);
    perform public.import_roadmap('{"schema_version":1,"request_id":"20000000-0000-4000-8000-000000000011",
      "roadmap":{"title":"Sample"},"stages":[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module",
      "topics":[{"key":"t","title":"Topic","prerequisites":[],"objectives":[{"key":"o","title":"Explain","description":"Explain it."}]}]}]}]}]}');
    select id into strict topic from public.roadmap_topics;
    perform public.set_roadmap_status((select id from public.roadmap_versions),'active',null,null);
    insert into public.course_providers(id,title,resource_type) values (provider,'Sample','Offline');
    insert into public.courses(id,title,kind,provider_id) values (course,'Sample','course',provider);
    perform public.add_course_content(course,version);
    perform public.add_course_content(course,version,activity,'Sample','lesson',p_topics=>array[topic]);
    insert into public.course_reports(version_id,percent,reported_on,source) values (version,25,current_date,'Manual');
    insert into public.course_subscriptions(provider_id,title,cost,currency) values (provider,'Sample',10.50,'INR');
    insert into public.course_opportunities(provider_id,title,url) values (provider,'Sample','https://example.invalid/');
    perform public.save_study_task(task,0,'Lesson','course',current_date,30,'scheduled',p_activity_id=>activity);
    perform public.log_study_session(lesson,task,null,null,current_date,20,'guided','Sample','Applied','Notes','Evidence',true,1);
    perform public.append_study_note(gen_random_uuid(),null,lesson,null,'Correction');
    perform public.record_review(gen_random_uuid(),(select id from public.review_items),0,'strong',current_date,null,null,null);
    perform public.create_assessment_question('30000000-0000-4000-8000-000000000001',topic,'What is 2+2?','exact','4');
    perform public.submit_assessment_attempt('30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','4','independent');
    perform public.record_competency('30000000-0000-4000-8000-000000000003',topic,3::smallint,'30000000-0000-4000-8000-000000000002',null,'Independent response');
    insert into public.portfolio_projects(id,user_id,title,problem,success_criteria)
      values('30000000-0000-4000-8000-000000000004',auth.uid(),'Synthetic project','Example problem','Demonstrate the behavior');
    insert into public.project_artifacts(id,user_id,project_id,kind,title,details,outcome,provenance,evidence_url)
      values(gen_random_uuid(),auth.uid(),'30000000-0000-4000-8000-000000000004','test','Tests','Verified','verified','independent','https://example.invalid/tests');
    insert into public.credentials(id,user_id,title,issuer,kind,course_version_id,roadmap_topic_id)
      values(gen_random_uuid(),auth.uid(),'Synthetic certificate','Issuer','course certificate',version,topic);
    insert into public.course_activity_weights(id,user_id,activity_id,weight,rationale) values(gen_random_uuid(),auth.uid(),activity,3,'Synthetic weight');
    file := public.export_workspace();
    raise exception using errcode='P9010';
  exception when sqlstate 'P9010' then null;
  end;
  perform set_config('test.archive',file,true);
end $$;
select is(current_setting('test.archive')::jsonb#>>'{payload,version}','4','Versioned archive');
select is(jsonb_array_length(current_setting('test.archive')::jsonb#>'{payload,tables,public.profiles}'),1,'Only own records included');
select ok(not (current_setting('test.archive')::jsonb#>'{payload,tables}' ?| array['auth.users','careeros_private.backup_keys','careeros_private.owner_registry']),'No auth records, keys or registry');
select is(public.restore_workspace(current_setting('test.archive'))->>'ready','false','Validation alone grants no recovery rights');
select throws_ok($$select public.restore_workspace(current_setting('test.archive'),true)$$,'42501',null::text,'Target requires admin enablement');
select throws_ok($$select public.restore_workspace('broken')$$,'22023',null::text,'Malformed JSON rejected');
select throws_ok($$select public.restore_workspace(replace(current_setting('test.archive'),'Synthetic goal','Changed goal'))$$,'22023',null::text,'Tampering rejected');

reset role;
update careeros_private.owner_registry set user_id='10000000-0000-4000-8000-000000000002';
insert into careeros_private.backup_keys(purpose,secret)
  select 'recover',secret from careeros_private.backup_keys where purpose='sign';
create function public.test_late_failure() returns trigger language plpgsql as $$
begin raise exception 'Synthetic failure' using errcode='23514'; end $$;
create trigger test_late_failure before insert on public.course_completions for each row execute function public.test_late_failure();
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
-- Derive a valid historical-format archive using the synthetic signing key.
do $$
declare payload jsonb; signing_key bytea;
begin
  payload := (current_setting('test.archive')::jsonb->'payload') || '{"version":1}'::jsonb;
  payload := jsonb_set(payload,'{tables}',(select jsonb_object_agg(key,value)
    from jsonb_each(payload->'tables') where key=any(careeros_private.backup_tables_v1())));
  select secret into strict signing_key from careeros_private.backup_keys where purpose='sign';
  perform set_config('test.legacy',jsonb_build_object('payload',payload,'mac',
     encode(extensions.hmac(convert_to(payload::text,'UTF8'),signing_key,'sha256'),'hex'))::text,true);
  payload := (current_setting('test.archive')::jsonb->'payload') || '{"version":2}'::jsonb;
  payload := jsonb_set(payload,'{tables}',(select jsonb_object_agg(key,value)
    from jsonb_each(payload->'tables') where key=any(careeros_private.backup_tables_v2())));
  perform set_config('test.legacy_v2',jsonb_build_object('payload',payload,'mac',
     encode(extensions.hmac(convert_to(payload::text,'UTF8'),signing_key,'sha256'),'hex'))::text,true);
  payload := (current_setting('test.archive')::jsonb->'payload') || '{"version":3}'::jsonb;
  payload := jsonb_set(payload,'{tables}',(select jsonb_object_agg(key,value)
    from jsonb_each(payload->'tables') where key=any(careeros_private.backup_tables_v3())));
  perform set_config('test.legacy_v3',jsonb_build_object('payload',payload,'mac',
     encode(extensions.hmac(convert_to(payload::text,'UTF8'),signing_key,'sha256'),'hex'))::text,true);
end $$;
set local role authenticated;
select is(public.restore_workspace(current_setting('test.legacy_v3'))->>'ready','true','Authenticated v3 archive remains eligible');
select is(public.restore_workspace(current_setting('test.legacy_v3'))#>>'{counts,public.course_activity_weights}','0','v3 has no v4 weight rows');
select is(public.restore_workspace(current_setting('test.legacy_v2'))->>'ready','true','Authenticated v2 archive remains eligible');
select is(public.restore_workspace(current_setting('test.legacy_v2'))#>>'{counts,public.credentials}','0','v2 has no v3 credential rows');
select is(public.restore_workspace(current_setting('test.legacy'))->>'ready','true','Authenticated v1 archive remains eligible');
select is(public.restore_workspace(current_setting('test.legacy'))#>>'{counts,public.assessment_questions}','0','Historical archive has no v2 rows');
select throws_ok($$select public.restore_workspace(replace(current_setting('test.legacy'),'Synthetic goal','Changed legacy goal'))$$,'22023',null::text,'Tampered legacy signature rejected');
select is(public.restore_workspace(current_setting('test.archive'))->>'ready','true','Empty target ready');
select is((select count(*) from public.roadmaps),0::bigint,'Preview has no writes');
select throws_ok($$select public.restore_workspace(current_setting('test.archive'),true)$$,'22023',null::text,'Late failure aborts restore');
select is((select count(*) from public.study_sessions),0::bigint,'Earlier inserts rolled back');
select ok((select timezone is null from public.profiles),'Profile rolled back');
reset role;
alter table public.course_completions disable trigger test_late_failure;
set local role authenticated;
select is(public.restore_workspace(current_setting('test.archive'),true)->>'restored','true','Explicit recovery works after rollback');
select is((select sum(minutes) from public.study_sessions),20::bigint,'Session time counted once');
select is((select count(*) from public.study_task_history),2::bigint,'Task history not duplicated');
select is((select count(*) from public.review_attempts),1::bigint,'Review retained');
select is((select count(*) from public.assessment_attempts),1::bigint,'Assessment retained');
select is(public.read_assessment_feedback('30000000-0000-4000-8000-000000000002'),'4','Private expected answer rebound to restored owner');
select is((select level from public.competency_events),3::smallint,'Competency evidence retained');
select is((select count(*) from public.portfolio_projects),1::bigint,'Project retained');
select is((select count(*) from public.project_artifacts),1::bigint,'Typed artifact retained');
select is((select count(*) from public.credentials),1::bigint,'Credential retained with course link');
select is((select weight from public.course_activity_weights),3,'Course weight retained');
select is((select count(*) from public.course_completions),1::bigint,'Course completion retained');
select ok((select bool_and(snapshot->>'user_id'=auth.uid()::text) from public.study_task_history),'Snapshot ownership rebound');
select is((select preferences->>'number' from public.profiles),'12345678901234567890','Exact values preserved');
select is((select published_at from public.roadmap_versions),
  (current_setting('test.archive')::jsonb#>>'{payload,tables,public.roadmap_versions,0,published_at}')::timestamptz,
  'Original publication time preserved');
select is(public.import_roadmap(current_setting('test.archive')::jsonb#>'{payload,tables,careeros_private.roadmap_import_receipts,0,document}')->>'replayed',
  'true','Original import can still replay');
select throws_ok($$select public.restore_workspace(current_setting('test.archive'),true)$$,'42501',null::text,'Recovery key consumed');
reset role;
update careeros_private.backup_keys set consumed=false where purpose='recover';
set local role authenticated;
select throws_ok($$select public.restore_workspace(current_setting('test.archive'),true)$$,'55000',null::text,'Even authorized recovery cannot overwrite data');
reset role;
select is((select count(*) from pg_trigger where tgname in
    ('guard_roadmap_version','record_study_task_history','record_course_completion','guard_course_schedule','set_updated_at')
    and tgenabled<>'O'),0::bigint,'Every temporarily suspended trigger was re-enabled');
select * from finish();
rollback;
