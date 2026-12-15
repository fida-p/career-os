-- Manual course catalog and activity records. No provider credentials, network
-- integration, separate time counter or automatic competency changes.
begin;

create table public.course_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  title text not null check (title ~ '[^[:space:]]' and length(title)<=200),
  resource_type text not null check (resource_type ~ '[^[:space:]]' and length(resource_type)<=120),
  archived boolean not null default false,
  unique(user_id,id)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  title text not null check (title ~ '[^[:space:]]' and length(title)<=200),
  kind text not null check (kind in ('course','programme')),
  provider_id uuid not null,
  programme_id uuid,
  programme_kind text not null default 'programme' check (programme_kind='programme'),
  check (kind='course' or programme_id is null),
  institution text check (length(institution)<=200),
  instructor text check (length(instructor)<=200),
  url text check (length(url)<=2048 and url ~ '^https?://[^[:space:]@/]+(/[^[:space:]]*)?$'),
  description text check (length(description)<=4000),
  category text check (length(category)<=200),
  difficulty text check (length(difficulty)<=120),
  prerequisites text check (length(prerequisites)<=2000),
  duration text check (length(duration)<=120),
  outcomes text check (length(outcomes)<=2000),
  certificate text check (length(certificate)<=500),
  access_cost text check (length(access_cost)<=500),
  archived boolean not null default false,
  unique(user_id,id),
  unique(user_id,id,kind),
  foreign key (user_id,provider_id) references public.course_providers(user_id,id),
  foreign key (user_id,programme_id,programme_kind) references public.courses(user_id,id,kind)
);

-- Single learner: each version has one enrollment. Content is append-only.
-- Starting a new version does not change earlier dates, mappings or evidence.
create table public.course_versions (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  course_id uuid not null,
  title text not null,
  version_number int not null check (version_number>0),
  status text not null default 'considering' check (status in ('considering','planned','enrolled','in progress','paused','completed','dropped')),
  enrolled_on date check (isfinite(enrolled_on)),
  planned_start date check (isfinite(planned_start)),
  deadline date check (isfinite(deadline)),
  completed_on date check (isfinite(completed_on)),
  priority int check (priority between 1 and 5),
  notes text check (length(notes)<=4000),
  structure_known boolean not null default false,
  created_at timestamptz not null default now(),
  check (completed_on >= enrolled_on),
  check ((status='completed') = (completed_on is not null)),
  unique(user_id,id),
  unique(user_id,course_id,version_number),
  foreign key (user_id,course_id) references public.courses(user_id,id)
);

create table public.course_activities (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  version_id uuid not null,
  parent_id uuid,
  position int not null check (position>0),
  title text not null check (title ~ '[^[:space:]]' and length(title)<=200),
  kind text not null check (kind in ('module','lesson','reading','video','quiz','lab','assignment','project','assessment','exam preparation')),
  required boolean not null,
  unique(user_id,id),
  unique(user_id,version_id,id),
  unique(user_id,version_id,position),
  foreign key (user_id,version_id) references public.course_versions(user_id,id),
  foreign key (user_id,version_id,parent_id) references public.course_activities(user_id,version_id,id)
);

-- A membership pins a stable topic to one exact version. Objective mappings
-- additionally enforce that the stable objective belongs to that snapshot.
create unique index roadmap_objective_membership_key on public.roadmap_objectives(user_id,roadmap_topic_id,objective_id);
create table public.course_mappings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  version_id uuid not null,
  activity_id uuid,
  roadmap_topic_id uuid not null,
  foreign key (user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id),
  objective_id uuid,
  unique nulls not distinct(user_id,version_id,activity_id,roadmap_topic_id,objective_id),
  foreign key (user_id,version_id) references public.course_versions(user_id,id),
  foreign key (user_id,version_id,activity_id) references public.course_activities(user_id,version_id,id),
  foreign key (user_id,roadmap_topic_id,objective_id) references public.roadmap_objectives(user_id,roadmap_topic_id,objective_id)
);

create table public.course_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  version_id uuid not null,
  percent int not null check (percent between 0 and 100),
  reported_on date not null check (isfinite(reported_on)),
  source text not null check (source ~ '[^[:space:]]' and length(source)<=200),
  foreign key (user_id,version_id) references public.course_versions(user_id,id)
);

create table public.course_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  provider_id uuid not null,
  title text not null check (title ~ '[^[:space:]]' and length(title)<=200),
  starts_on date check (isfinite(starts_on)),
  ends_on date check (isfinite(ends_on)),
  renewal date check (isfinite(renewal)),
  cost numeric(12,2) check (cost>=0 and cost<'Infinity'::numeric),
  currency text check (currency ~ '^[A-Z]{3}$'),
  check (cost is null or currency is not null),
  financial_aid text check (length(financial_aid)<=500),
  extra_fees text check (length(extra_fees)<=500),
  included_courses text check (length(included_courses)<=2000),
  coverage text not null default 'unverified' check (coverage in ('unverified','verified','excluded')),
  recommended_limit int check (recommended_limit between 1 and 100),
  archived boolean not null default false,
  check (ends_on >= starts_on),
  foreign key (user_id,provider_id) references public.course_providers(user_id,id)
);

create table public.course_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  provider_id uuid not null,
  title text not null check (title ~ '[^[:space:]]' and length(title)<=200),
  url text not null check (length(url)<=2048 and url ~ '^https?://[^[:space:]@/]+(/[^[:space:]]*)?$'),
  eligibility text check (length(eligibility)<=1000),
  relevance text check (length(relevance)<=1000),
  learning_cost text check (length(learning_cost)<=500),
  certificate_cost text check (length(certificate_cost)<=500),
  exam_cost text check (length(exam_cost)<=500),
  coverage text check (length(coverage)<=500),
  extra_fees text check (length(extra_fees)<=500),
  deadline date check (isfinite(deadline)),
  checked_on date check (isfinite(checked_on)),
  verification text not null default 'unverified' check (verification in ('unverified','verified','outdated','unavailable')),
  check (verification <> 'verified' or checked_on is not null),
  archived boolean not null default false,
  foreign key (user_id,provider_id) references public.course_providers(user_id,id)
);

alter table public.study_tasks drop constraint study_tasks_no_activity,
  add foreign key (user_id,activity_id) references public.course_activities(user_id,id);
create table public.course_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) default auth.uid(),
  activity_id uuid not null,
  session_id uuid not null,
  completed_on date not null check (isfinite(completed_on)),
  unique(user_id,activity_id),
  unique(user_id,session_id),
  foreign key (user_id,activity_id) references public.course_activities(user_id,id),
  foreign key (user_id,session_id) references public.study_sessions(user_id,id)
);

-- Activity completion affects scheduling only. No competency is inferred.
create or replace function careeros_private.has_completed_topic(p_owner uuid,p_topic uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (select from public.study_tasks t where t.user_id=p_owner
    and t.roadmap_topic_id=p_topic and t.status='completed')
    or exists (select from public.course_completions c join public.course_mappings m
      on c.user_id=m.user_id and c.activity_id=m.activity_id
      where c.user_id=p_owner and m.roadmap_topic_id=p_topic)
$$;


-- Reuse the open task for a lesson. Cancellation permits a new schedule.
create unique index one_course_task on public.study_tasks(user_id,activity_id)
  where activity_id is not null and status <> 'cancelled';

-- Direct single-record edits use column grants. Only the RPC and triggers
-- below can create content, mappings or completion history.
do $$
declare t text; columns_allowed text;
begin
  foreach t in array array['course_providers','courses','course_versions','course_activities','course_mappings',
                           'course_reports','course_subscriptions','course_opportunities','course_completions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy owner_access on public.%I for all to authenticated
      using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))
      with check ((select careeros_private.is_owner()) and user_id=(select auth.uid()))', t);
    columns_allowed := case t
      when 'course_providers' then 'title,resource_type,archived'
      when 'courses' then 'title,provider_id,programme_id,institution,instructor,url,description,category,difficulty,prerequisites,duration,outcomes,certificate,access_cost,archived'
      when 'course_subscriptions' then 'provider_id,title,starts_on,ends_on,renewal,cost,currency,financial_aid,extra_fees,included_courses,coverage,recommended_limit,archived'
      when 'course_opportunities' then 'provider_id,title,url,eligibility,relevance,learning_cost,certificate_cost,exam_cost,coverage,extra_fees,deadline,checked_on,verification,archived'
    end;
    if columns_allowed is not null then
      execute format('grant insert(id,%s%s),update(%s) on public.%I to authenticated',
        columns_allowed,case when t='courses' then ',kind' else '' end,columns_allowed,t);
    end if;
  end loop;
end $$;
grant update(status,enrolled_on,planned_start,deadline,completed_on,priority,notes,structure_known)
  on public.course_versions to authenticated;
grant insert(id,version_id,percent,source,reported_on) on public.course_reports to authenticated;

-- Create either a new enrollment version or an activity, together with its
-- mappings. ID collisions and invalid mappings abort the entire statement.
create function public.add_course_content(
  p_course_id uuid, p_version_id uuid, p_activity_id uuid default null,
  p_title text default null, p_kind text default null, p_parent_id uuid default null,
  p_required boolean default true, p_topics uuid[] default '{}', p_objectives uuid[] default '{}'
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  course_title text;
  next_number int;
begin
  if u is null or not careeros_private.is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=u for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  select title into course_title from public.courses where user_id=u and id=p_course_id and not archived for update;
  if not found or p_topics is null or p_objectives is null or cardinality(p_topics)+cardinality(p_objectives)>1000 then
    raise exception 'Check course and mappings' using errcode='22023';
  end if;
  if p_activity_id is null then
    select coalesce(max(version_number),0)+1 into next_number from public.course_versions where user_id=u and course_id=p_course_id;
    insert into public.course_versions(id,user_id,course_id,title,version_number)
      values (p_version_id,u,p_course_id,course_title,next_number);
  else
    perform 1 from public.course_versions where user_id=u and id=p_version_id and course_id=p_course_id
      and not structure_known and status not in ('completed','dropped') for update;
    if not found or p_parent_id=p_activity_id then raise exception 'Check version and activity' using errcode='22023'; end if;
    select coalesce(max(position),0)+1 into next_number from public.course_activities where user_id=u and version_id=p_version_id;
    insert into public.course_activities(id,user_id,version_id,parent_id,position,title,kind,required)
      values(p_activity_id,u,p_version_id,p_parent_id,next_number,p_title,p_kind,p_required);
  end if;
  insert into public.course_mappings(user_id,version_id,activity_id,roadmap_topic_id)
    select u,p_version_id,p_activity_id,t.id from public.roadmap_topics t
      join public.roadmap_versions r on r.id=t.version_id and r.user_id=t.user_id
      where t.user_id=u and t.id=any(p_topics) and r.status='published';
  get diagnostics next_number = row_count;
  if next_number<>cardinality(p_topics) then raise exception 'Invalid topic mappings' using errcode='22023'; end if;
  insert into public.course_mappings(user_id,version_id,activity_id,roadmap_topic_id,objective_id)
    select u,p_version_id,p_activity_id,o.roadmap_topic_id,o.objective_id from public.roadmap_objectives o
      join public.roadmap_versions r on r.id=o.version_id and r.user_id=o.user_id
      where o.user_id=u and o.id=any(p_objectives) and r.status='published';
  get diagnostics next_number = row_count;
  if next_number<>cardinality(p_objectives) then raise exception 'Invalid objective mappings' using errcode='22023'; end if;
  return coalesce(p_activity_id,p_version_id);
end $$;
revoke all on function public.add_course_content(uuid,uuid,uuid,text,text,uuid,boolean,uuid[],uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.add_course_content(uuid,uuid,uuid,text,text,uuid,boolean,uuid[],uuid[]) to authenticated;

-- Version mappings describe broad coverage. Only explicit activity mappings
-- trigger prerequisite checks and reviews for that particular lesson.
create function careeros_private.guard_course_schedule() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.activity_id is null then return new; end if;
  if new.status='completed' and not exists (select from public.study_sessions s
    where s.user_id=new.user_id and s.task_id=new.id and s.completed_task) then
    raise exception 'Complete the activity when logging a session' using errcode='23514';
  end if;
  if new.status<>'scheduled' then return new; end if;
  if not exists (select from public.course_activities a
    join public.course_versions v on v.user_id=a.user_id and v.id=a.version_id
    join public.courses c on c.user_id=v.user_id and c.id=v.course_id
    where a.user_id=new.user_id and a.id=new.activity_id and not c.archived
      and v.status not in ('completed','dropped')) then
    raise exception 'Course unavailable for scheduling' using errcode='23514';
  end if;
  if nullif(btrim(new.override_reason),'') is null and exists (
    select from public.course_mappings m join public.topic_prerequisites p
      on p.user_id=m.user_id and p.roadmap_topic_id=m.roadmap_topic_id
    where m.user_id=new.user_id and m.activity_id=new.activity_id
      and not careeros_private.has_completed_topic(p.user_id,p.prerequisite_topic_id)
  ) then raise exception 'course prerequisite requires override' using errcode='23514'; end if;
  return new;
end $$;
create trigger guard_course_schedule before insert or update on public.study_tasks
for each row execute function careeros_private.guard_course_schedule();

create function careeros_private.record_course_completion() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  activity uuid;
  topic uuid;
begin
  if not new.completed_task or new.task_id is null then return new; end if;
  select activity_id into activity from public.study_tasks where user_id=new.user_id and id=new.task_id;
  if activity is null then return new; end if;
  insert into public.course_completions(user_id,activity_id,session_id,completed_on)
    values(new.user_id,activity,new.id,new.studied_on) on conflict(user_id,activity_id) do nothing;
  for topic in select distinct roadmap_topic_id from public.course_mappings
    where user_id=new.user_id and activity_id=activity loop
    perform careeros_private.start_review(new.user_id,topic,new.studied_on);
  end loop;
  return new;
end $$;
create trigger record_course_completion after insert on public.study_sessions
for each row execute function careeros_private.record_course_completion();

revoke all on function careeros_private.record_course_completion(),careeros_private.guard_course_schedule()
  from public,anon,authenticated,service_role;
commit;
