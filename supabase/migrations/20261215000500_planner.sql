-- Manual planner, FR-06, FR-08, FR-20. Dates use the owner's calendar.
begin;
create unique index goals_owner_id on public.goals(user_id,id);
create table public.study_tasks (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  title text not null check (char_length(title) between 1 and 200 and title ~ '[^[:space:]]'),
  kind text not null check (kind in ('learning','practice','revision','assessment','project','career','course','academic','interview','other')),
  scheduled_date date not null check (scheduled_date between date '0001-01-01' and date '9999-12-31'),
  deadline date check (deadline between date '0001-01-01' and date '9999-12-31'),
  estimated_minutes integer not null check (estimated_minutes between 1 and 1440),
  status text not null check (status in ('scheduled','completed','deferred','cancelled')),
  roadmap_topic_id uuid,
  goal_id uuid,
  project text check (char_length(project) between 1 and 200),
  activity_id uuid,
  override_reason text check (char_length(override_reason) between 1 and 1000 and override_reason ~ '[^[:space:]]'),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,id),
  foreign key (user_id,goal_id) references public.goals(user_id,id),
  -- This is replaced with a course FK and prerequisite checks by the courses migration.
  constraint study_tasks_no_activity check (activity_id is null)
);
-- Membership IDs are globally unique. Keep version-specific links, including on historical tasks.
create unique index roadmap_topics_owner_membership on public.roadmap_topics(user_id,id);
alter table public.study_tasks add foreign key (user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id);
create index study_tasks_calendar on public.study_tasks(user_id,scheduled_date);
create index study_tasks_completed_topic on public.study_tasks(user_id,roadmap_topic_id) where status='completed';

create table public.study_task_history (
  user_id uuid not null,
  task_id uuid not null,
  revision integer not null check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  changed_at timestamptz not null default now(),
  primary key (user_id,task_id,revision),
  foreign key (user_id,task_id) references public.study_tasks(user_id,id)
);

alter table public.study_tasks enable row level security;
alter table public.study_task_history enable row level security;
revoke all on public.study_tasks, public.study_task_history from public, anon, authenticated, service_role;
grant select on public.study_tasks, public.study_task_history to authenticated;
create policy owner_read on public.study_tasks for select to authenticated
  using ((select careeros_private.is_owner()) and user_id=(select auth.uid()));
create policy owner_read on public.study_task_history for select to authenticated
  using ((select careeros_private.is_owner()) and user_id=(select auth.uid()));

-- Preserve the original plan, reschedules, override reasons and completion from any authorized RPC.
create function careeros_private.track_study_task() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_when = 'BEFORE' then
    if old.status in ('completed','cancelled') or (new.id,new.user_id,new.activity_id)
       is distinct from (old.id,old.user_id,old.activity_id) then
      raise exception 'Task identity and final states are immutable' using errcode='55000';
    end if;
    new.revision := old.revision + 1;
    new.updated_at := now();
  else
    insert into public.study_task_history(user_id,task_id,revision,snapshot)
    values (new.user_id,new.id,new.revision,to_jsonb(new));
  end if;
  return new;
end; $$;
revoke all on function careeros_private.track_study_task() from public, anon, authenticated, service_role;
create trigger advance_study_task before update on public.study_tasks
  for each row execute function careeros_private.track_study_task();
create trigger record_study_task_history after insert or update on public.study_tasks
  for each row execute function careeros_private.track_study_task();

-- Serialize budget changes and task scheduling on the same profile lock. Reductions
-- leave plans intact and show conflicts for manual resolution in the planner.
create function careeros_private.lock_planner_profile() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles where user_id=new.user_id for update;
  return new;
end; $$;
revoke all on function careeros_private.lock_planner_profile() from public, anon, authenticated, service_role;
create trigger lock_planner_plan before insert or update on public.study_capacity_plans
  for each row execute function careeros_private.lock_planner_profile();
create trigger lock_planner_day before insert or update on public.daily_availability
  for each row execute function careeros_private.lock_planner_profile();

-- Lock before reading budgets. Weekly limit is conservative when a new
-- plan takes effect midweek. Unconfigured days supply no capacity.
create function careeros_private.check_study_budget(
  p_owner uuid, p_task uuid, p_day date, p_minutes integer
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  monday date := p_day - (extract(isodow from p_day)::int - 1);
  day_limit int;
  week_limit int;
  day_used bigint;
  week_used bigint;
begin
  with budgets as (
    select monday+i as d, plan.weekly_capacity_minutes as cap, a.available_minutes as minutes
    from generate_series(0,6) as days(i)
    cross join lateral (
      select id, weekly_capacity_minutes from public.study_capacity_plans
      where user_id=p_owner and effective_from <= monday+i
      order by effective_from desc limit 1
    ) plan
    join public.daily_availability a on a.user_id=p_owner and a.plan_id=plan.id and a.weekday=i+1
    where (select count(*) from public.daily_availability x where x.user_id=p_owner and x.plan_id=plan.id)=7
  )
  select max(minutes) filter (where d=p_day), least(sum(minutes),min(cap))
  into day_limit, week_limit from budgets;
  select coalesce(sum(estimated_minutes) filter (where scheduled_date=p_day),0), coalesce(sum(estimated_minutes),0)
  into day_used, week_used from public.study_tasks
  where user_id=p_owner and id<>p_task and status in ('scheduled','completed')
    and scheduled_date between monday and monday+6;
  if day_limit is null or week_limit is null then
    raise exception 'Capacity missing' using errcode='23514';
  elsif day_used + p_minutes > day_limit then
    raise exception 'Daily capacity exceeded' using errcode='23514';
  elsif week_used + p_minutes > week_limit then
    raise exception 'Weekly capacity exceeded' using errcode='23514';
  end if;
end; $$;
revoke all on function careeros_private.check_study_budget(uuid,uuid,date,integer) from public,anon,authenticated,service_role;

-- Activity completion affects scheduling only. No competency is inferred.
create function careeros_private.has_completed_topic(p_owner uuid,p_topic uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (select from public.study_tasks t where t.user_id=p_owner
    and t.roadmap_topic_id=p_topic and t.status='completed')
$$;
revoke all on function careeros_private.has_completed_topic(uuid,uuid) from public,anon,authenticated,service_role;

create function public.save_study_task(
  p_id uuid, p_expected_revision integer, p_title text, p_kind text,
  p_scheduled_date date, p_estimated_minutes integer, p_status text,
  p_deadline date default null, p_roadmap_topic_id uuid default null, p_goal_id uuid default null,
  p_project text default null, p_activity_id uuid default null, p_override_reason text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  zone_name text;
  previous public.study_tasks%rowtype;
  reason text := nullif(btrim(p_override_reason),'');
begin
  if uid is null or not careeros_private.is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  select timezone into zone_name from public.profiles where user_id=uid for update;
  if not found then raise exception 'Owner profile required' using errcode='42501'; end if;
  if p_id is null or p_scheduled_date is null or not isfinite(p_scheduled_date)
     or p_scheduled_date not between date '0001-01-01' and date '9999-12-31'
     or p_estimated_minutes is null or p_estimated_minutes not between 1 and 1440 then
    raise exception 'Invalid task details' using errcode='22023';
  end if;
  select * into previous from public.study_tasks where id=p_id and user_id=uid;
  if p_expected_revision is distinct from coalesce(previous.revision,0) then
    raise exception 'Task changed' using errcode='40001';
  end if;
  if p_status = 'scheduled' then
    if zone_name is null or p_scheduled_date < (now() at time zone zone_name)::date then
      raise exception 'Choose a current or future day' using errcode='22023';
    end if;
    if p_scheduled_date > p_deadline then
      raise exception 'Task exceeds deadline' using errcode='22023';
    end if;
    if p_roadmap_topic_id is not null and not exists (
      select 1 from public.roadmap_topics t join public.roadmap_versions v
        on v.user_id=t.user_id and v.id=t.version_id
      where t.user_id=uid and t.id=p_roadmap_topic_id and v.status='published'
    ) then raise exception 'Invalid topic' using errcode='22023'; end if;
    if reason is null and exists (
      select 1 from public.topic_prerequisites edge
      where edge.user_id=uid and edge.roadmap_topic_id=p_roadmap_topic_id
        and not careeros_private.has_completed_topic(uid,edge.prerequisite_topic_id)
    ) then raise exception 'Prerequisite requires override' using errcode='23514'; end if;
    perform careeros_private.check_study_budget(uid,p_id,p_scheduled_date,p_estimated_minutes);
  else
    -- Closing/defer actions never rewrite what was originally scheduled or
    -- silently bypass the capacity and prerequisite checks by changing status.
    if previous.id is null or p_status not in ('completed','deferred','cancelled')
       or (p_status <> 'cancelled' and previous.status <> 'scheduled')
       or (p_title,p_kind,p_scheduled_date,p_estimated_minutes,p_deadline,p_roadmap_topic_id,
           p_goal_id,p_project,p_activity_id,p_override_reason) is distinct from
          (previous.title,previous.kind,previous.scheduled_date,previous.estimated_minutes,previous.deadline,
           previous.roadmap_topic_id,previous.goal_id,previous.project,previous.activity_id,previous.override_reason)
    then raise exception 'Invalid task transition' using errcode='22023'; end if;
  end if;

  if previous.id is null then
    insert into public.study_tasks(id,user_id,title,kind,scheduled_date,estimated_minutes,status,
      deadline,roadmap_topic_id,goal_id,project,activity_id,override_reason)
    values (p_id,uid,btrim(p_title),p_kind,p_scheduled_date,p_estimated_minutes,p_status,
      p_deadline,p_roadmap_topic_id,p_goal_id,nullif(btrim(p_project),''),p_activity_id,reason);
  else
    update public.study_tasks set title=btrim(p_title), kind=p_kind, scheduled_date=p_scheduled_date,
      estimated_minutes=p_estimated_minutes, status=p_status, deadline=p_deadline,
      roadmap_topic_id=p_roadmap_topic_id, goal_id=p_goal_id, project=nullif(btrim(p_project),''),
      activity_id=p_activity_id, override_reason=reason
    where user_id=uid and id=p_id;
  end if;
  return p_id;
end; $$;
revoke all on function public.save_study_task(uuid,integer,text,text,date,integer,text,date,uuid,uuid,text,uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function public.save_study_task(uuid,integer,text,text,date,integer,text,date,uuid,uuid,text,uuid,text)
  to authenticated;
commit;
