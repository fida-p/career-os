-- FR-07, FR-11 and FR-13. All linked writes run in one transaction.
begin;

-- A session is the sole unit of elapsed time. A request UUID doubles as the
-- immutable row ID so network retries cannot double-count minutes.
create table public.study_sessions (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  task_id uuid,
  version_id uuid,
  roadmap_topic_id uuid,
  objective_id uuid,
  studied_on date not null check (studied_on between date '0001-01-01' and date '9999-12-31'),
  minutes integer not null check (minutes between 1 and 1440),
  assistance text not null check (assistance in ('independent','guided','hinted','assisted')),
  source text not null check (source ~ '[^[:space:]]' and length(source) <= 2000),
  outcome text not null check (outcome ~ '[^[:space:]]' and length(outcome) <= 2000),
  notes text check (length(notes) <= 20000),
  evidence text check (length(evidence) <= 10000),
  completed_task boolean not null,
  created_at timestamptz not null default now(),
  unique (user_id,id),
  foreign key (user_id,task_id) references public.study_tasks(user_id,id),
  foreign key (user_id,version_id,roadmap_topic_id) references public.roadmap_topics(user_id,version_id,id),
  foreign key (user_id,version_id,objective_id) references public.roadmap_objectives(user_id,version_id,objective_id),
  check ((version_id is null) = (roadmap_topic_id is null)),
  check (roadmap_topic_id is not null or objective_id is null),
  check (task_id is not null or not completed_task)
);
create index study_sessions_task on public.study_sessions(user_id,task_id);
create index study_sessions_date on public.study_sessions(user_id,studied_on);
create index study_sessions_topic on public.study_sessions(user_id,roadmap_topic_id);

-- One append-only note thread per topic (draft) or session (corrections).
-- Optimistic parent checks protect against stale saves from another device.
create table public.study_notes (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  session_id uuid,
  version_id uuid,
  roadmap_topic_id uuid,
  previous_id uuid,
  body text not null check (body ~ '[^[:space:]]' and length(body) <= 20000),
  created_at timestamptz not null default now(),
  unique (user_id,id),
  unique (user_id,previous_id),
  foreign key (user_id,previous_id) references public.study_notes(user_id,id),
  foreign key (user_id,session_id) references public.study_sessions(user_id,id),
  foreign key (user_id,version_id,roadmap_topic_id) references public.roadmap_topics(user_id,version_id,id),
  check ((version_id is null) = (roadmap_topic_id is null)),
  check ((session_id is null) <> (roadmap_topic_id is null))
);
create unique index study_note_root_topic on public.study_notes(user_id,roadmap_topic_id) where previous_id is null;
create unique index study_note_root_session on public.study_notes(user_id,session_id) where previous_id is null;

-- Version-specific membership avoids applying a new rubric to old reviews.
create table public.review_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id),
  version_id uuid not null,
  roadmap_topic_id uuid not null,
  learned_on date not null check (learned_on between date '0001-01-01' and date '9999-12-31'),
  last_reviewed_on date check (last_reviewed_on >= learned_on),
  step integer not null default 0 check (step between 0 and 7),
  due_date date not null check (due_date >= learned_on and due_date <= date '9999-12-31'),
  corrective boolean not null default false,
  revision integer not null default 0 check (revision >= 0),
  unique (user_id,id),
  unique (user_id,roadmap_topic_id),
  foreign key (user_id,version_id,roadmap_topic_id) references public.roadmap_topics(user_id,version_id,id)
);
create index review_items_due on public.review_items(user_id,due_date);

create table public.review_attempts (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  review_id uuid not null,
  expected_revision integer not null check (expected_revision >= 0),
  rating text not null check (rating in ('strong','partial','failed','override')),
  reviewed_on date,
  reflection text check (length(reflection) <= 4000),
  override_reason text check (override_reason ~ '[^[:space:]]' and length(override_reason) <= 500),
  previous_due date not null,
  next_due date not null,
  previous_step integer not null,
  next_step integer not null,
  created_at timestamptz not null default now(),
  unique (user_id,review_id,expected_revision),
  foreign key (user_id,review_id) references public.review_items(user_id,id),
  check ((rating = 'override') = (reviewed_on is null)),
  check ((rating = 'override') = (override_reason is not null))
);

do $$
declare t text;
begin
  foreach t in array array['study_sessions','study_notes','review_items','review_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public,anon,authenticated,service_role', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))', t);
  end loop;
end $$;

create function careeros_private.lock_learner() returns date
language plpgsql security invoker set search_path = '' as $$
declare zone text;
begin
  if auth.uid() is null or not careeros_private.is_owner() then
    raise exception 'Owner required' using errcode='42501';
  end if;
  select timezone into zone from public.profiles where user_id=auth.uid() for update;
  if not found then raise exception 'Profile required' using errcode='42501'; end if;
  return (pg_catalog.now() at time zone zone)::date;
end $$;

create function careeros_private.keep_session_topic() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.roadmap_topic_id is distinct from old.roadmap_topic_id
    and exists (select from public.study_sessions where user_id=old.user_id and task_id=old.id) then
    raise exception 'Task has linked sessions' using errcode='23514';
  end if;
  return new;
end $$;
create trigger keep_session_topic before update of roadmap_topic_id on public.study_tasks
  for each row execute function careeros_private.keep_session_topic();

-- Called by session and course completion flows under the owner profile lock.
create function careeros_private.start_review(p_user uuid,p_topic uuid,p_date date) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_version uuid;
begin
  select version_id into strict v_version from public.roadmap_topics where user_id=p_user and id=p_topic;
  insert into public.review_items(user_id,version_id,roadmap_topic_id,learned_on,due_date)
    values(p_user,v_version,p_topic,p_date,p_date)
    on conflict (user_id,roadmap_topic_id) do nothing;
end $$;
revoke all on function careeros_private.lock_learner(),careeros_private.keep_session_topic(),
  careeros_private.start_review(uuid,uuid,date) from public,anon,authenticated,service_role;

create function public.log_study_session(
  p_id uuid, p_task uuid, p_topic uuid, p_objective uuid, p_date date, p_minutes integer,
  p_assistance text, p_source text, p_outcome text, p_notes text, p_evidence text, p_complete boolean,
  p_task_revision integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := careeros_private.lock_learner();
  old_row public.study_sessions%rowtype;
  task public.study_tasks%rowtype;
  v_version uuid;
begin
  select * into old_row from public.study_sessions where user_id=uid and id=p_id;
  if found then
    if (old_row.task_id,old_row.roadmap_topic_id,old_row.objective_id,old_row.studied_on,old_row.minutes,
        old_row.assistance,old_row.source,old_row.outcome,old_row.notes,old_row.evidence,old_row.completed_task)
      is distinct from (p_task,p_topic,p_objective,p_date,p_minutes,p_assistance,p_source,p_outcome,p_notes,p_evidence,p_complete) then
      raise exception 'Conflicting session retry' using errcode='22023';
    end if;
    return p_id;
  end if;
  if today is null or p_date is null or p_date > today then
    raise exception 'Set timezone and supply a valid learning date' using errcode='22023';
  end if;
  -- A committed retry above remains valid after completion advances the task.
  -- A new session must still refer to the exact plan the learner reviewed.
  if p_task is null and p_task_revision is not null then
    raise exception 'Unexpected task revision' using errcode='22023';
  end if;
  if p_task is not null then
    select * into task from public.study_tasks where user_id=uid and id=p_task for update;
    if not found or task.status <> 'scheduled' or task.revision is distinct from p_task_revision
       or task.roadmap_topic_id is distinct from p_topic then
      raise exception 'Task changed or unavailable' using errcode='40001';
    end if;
  end if;
  if p_topic is not null then
    select t.version_id into v_version
      from public.roadmap_topics t join public.roadmap_versions v on v.id=t.version_id and v.user_id=t.user_id
      where t.id=p_topic and t.user_id=uid and v.status='published';
    if not found or (p_objective is not null and not exists (
      select from public.roadmap_objectives where user_id=uid and version_id=v_version
        and roadmap_topic_id=p_topic and objective_id=p_objective
    )) then raise exception 'Invalid topic or objective' using errcode='22023'; end if;
  end if;
  insert into public.study_sessions(id,user_id,task_id,version_id,roadmap_topic_id,objective_id,
    studied_on,minutes,assistance,source,outcome,notes,evidence,completed_task)
    values(p_id,uid,p_task,v_version,p_topic,p_objective,p_date,p_minutes,p_assistance,p_source,p_outcome,p_notes,p_evidence,p_complete);
  if p_complete then
    update public.study_tasks set status='completed' where user_id=uid and id=p_task;
  end if;
  if p_topic is not null then perform careeros_private.start_review(uid,p_topic,p_date); end if;
  return p_id;
end $$;

create function public.append_study_note(p_id uuid,p_topic uuid,p_session uuid,p_previous uuid,p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_version uuid;
  old_row public.study_notes%rowtype;
begin
  perform careeros_private.lock_learner();
  select * into old_row from public.study_notes where user_id=uid and id=p_id;
  if found then
    if (old_row.roadmap_topic_id,old_row.session_id,old_row.previous_id,old_row.body)
      is distinct from (p_topic,p_session,p_previous,p_body) then
      raise exception 'Conflicting note retry' using errcode='22023';
    end if;
    return p_id;
  end if;
  if p_topic is not null then
    select t.version_id into v_version from public.roadmap_topics t
      join public.roadmap_versions v on v.id=t.version_id and v.user_id=t.user_id
      where t.id=p_topic and t.user_id=uid and v.status='published';
    if not found then raise exception 'Topic unavailable' using errcode='22023'; end if;
  end if;
  if p_previous is not null and not exists (select from public.study_notes where user_id=uid and id=p_previous
    and roadmap_topic_id is not distinct from p_topic and session_id is not distinct from p_session) then
    raise exception 'Previous note does not belong to this thread' using errcode='22023';
  end if;
  insert into public.study_notes(id,user_id,version_id,roadmap_topic_id,session_id,previous_id,body)
    values(p_id,uid,v_version,p_topic,p_session,p_previous,p_body);
  return p_id;
end $$;

create function public.record_review(
  p_id uuid,p_review uuid,p_revision integer,p_rating text,p_date date,
  p_reflection text,p_override_date date,p_reason text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := careeros_private.lock_learner();
  item public.review_items%rowtype;
  prior public.review_attempts%rowtype;
  v_next date;
  v_step integer;
  gaps constant integer[] := array[1,2,4,7,16,30,30,90];
begin
  select * into prior from public.review_attempts where user_id=uid and id=p_id;
  if found then
    if (prior.review_id,prior.expected_revision,prior.rating,prior.reviewed_on,prior.reflection,prior.override_reason,
        case when prior.rating='override' then prior.next_due end)
      is distinct from (p_review,p_revision,p_rating,p_date,p_reflection,p_reason,p_override_date) then
      raise exception 'Conflicting review retry' using errcode='22023';
    end if;
    return p_id;
  end if;
  select * into item from public.review_items where user_id=uid and id=p_review for update;
  if not found or item.revision is distinct from p_revision then
    raise exception 'Review changed or unavailable' using errcode='40001';
  end if;
  if today is null then raise exception 'Timezone required' using errcode='22023'; end if;
  v_step := item.step;
  if p_rating='override' then
    if p_date is not null or p_override_date is null or p_override_date < today
       or p_reason is null or p_reason !~ '[^[:space:]]' then
      raise exception 'Supply a new due date and reason' using errcode='22023';
    end if;
    v_next := p_override_date;
  else
    if p_date is null or p_date < coalesce(item.last_reviewed_on,item.learned_on) or p_date > today
       or p_override_date is not null or p_reason is not null then
      raise exception 'Invalid review date or override' using errcode='22023';
    end if;
    case p_rating
      when 'strong' then v_next := p_date + gaps[item.step+1]; v_step := least(7,item.step+1);
      when 'partial' then v_next := p_date + greatest(1,gaps[item.step+1]/2);
      when 'failed' then v_next := p_date + 1; v_step := greatest(0,item.step-1);
      else raise exception 'Invalid rating' using errcode='22023';
    end case;
  end if;
  insert into public.review_attempts(id,user_id,review_id,expected_revision,rating,reviewed_on,
    reflection,override_reason,previous_due,next_due,previous_step,next_step)
    values(p_id,uid,p_review,p_revision,p_rating,p_date,p_reflection,p_reason,item.due_date,v_next,item.step,v_step);
  update public.review_items set step=v_step,due_date=v_next,revision=revision+1,
    last_reviewed_on=coalesce(p_date,last_reviewed_on),
    corrective=case when p_rating='override' then corrective else p_rating='failed' end
    where user_id=uid and id=p_review;
  return p_id;
end $$;

revoke all on function public.log_study_session(uuid,uuid,uuid,uuid,date,integer,text,text,text,text,text,boolean,integer),
  public.append_study_note(uuid,uuid,uuid,uuid,text), public.record_review(uuid,uuid,integer,text,date,text,date,text)
  from public,anon,authenticated,service_role;
grant execute on function public.log_study_session(uuid,uuid,uuid,uuid,date,integer,text,text,text,text,text,boolean,integer),
  public.append_study_note(uuid,uuid,uuid,uuid,text), public.record_review(uuid,uuid,integer,text,date,text,date,text)
  to authenticated;

commit;
