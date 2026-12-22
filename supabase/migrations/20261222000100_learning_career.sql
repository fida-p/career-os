-- Additive learning evidence and career workflows. No live data backfill.
begin;

create table public.assessment_questions (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  roadmap_topic_id uuid not null,
  prompt text not null check (length(btrim(prompt)) between 1 and 4000),
  grading text not null check (grading in ('exact','rubric')),
  created_at timestamptz not null default now(),
  unique(user_id,id),
  foreign key (user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id)
);
create table careeros_private.assessment_solutions (
  user_id uuid not null references public.profiles(user_id),
  question_id uuid not null,
  solution text not null check (length(btrim(solution)) between 1 and 4000),
  primary key(user_id,question_id),
  foreign key(user_id,question_id) references public.assessment_questions(user_id,id)
);
create table public.assessment_attempts (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  question_id uuid not null,
  answer text not null check (length(btrim(answer)) between 1 and 4000),
  assistance text not null check (assistance in ('independent','assisted')),
  matched boolean,
  created_at timestamptz not null default now(),
  unique(user_id,id),
  foreign key(user_id,question_id) references public.assessment_questions(user_id,id)
);
create table public.assessment_evaluations (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  attempt_id uuid not null,
  passed boolean not null,
  evidence text not null check(length(btrim(evidence)) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique(user_id,attempt_id),
  foreign key(user_id,attempt_id) references public.assessment_attempts(user_id,id)
);
create table public.competency_events (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  roadmap_topic_id uuid not null,
  level smallint not null check (level between 0 and 5),
  attempt_id uuid,
  session_id uuid,
  rationale text not null check(length(btrim(rationale)) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(attempt_id,session_id)=1),
  foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id),
  foreign key(user_id,attempt_id) references public.assessment_attempts(user_id,id),
  foreign key(user_id,session_id) references public.study_sessions(user_id,id)
);
create table public.learning_mistakes (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  roadmap_topic_id uuid not null,
  attempt_id uuid,
  summary text not null check(length(btrim(summary)) between 1 and 1000),
  root_cause text not null check(length(btrim(root_cause)) between 1 and 2000),
  corrective_action text not null check(length(btrim(corrective_action)) between 1 and 2000),
  reassess_on date,
  created_at timestamptz not null default now(),
  unique(user_id,id),
  foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id),
  foreign key(user_id,attempt_id) references public.assessment_attempts(user_id,id)
);
create table public.mistake_updates (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  mistake_id uuid not null,
  state text not null check(state in ('open','corrective practice','reassessment','resolved')),
  evidence text not null check(length(btrim(evidence)) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key(user_id,mistake_id) references public.learning_mistakes(user_id,id)
);

create table public.portfolio_projects (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  title text not null check(length(btrim(title)) between 1 and 200),
  problem text not null check(length(btrim(problem)) between 1 and 4000),
  success_criteria text not null check(length(btrim(success_criteria)) between 1 and 4000),
  repository_url text check(length(repository_url)<=2048 and repository_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
  created_at timestamptz not null default now(),
  unique(user_id,id)
);
create table public.project_updates (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  project_id uuid not null,
  state text not null check(state in ('planned','active','paused','completed','archived')),
  milestone text not null check(length(btrim(milestone)) between 1 and 500),
  details text not null check(length(btrim(details)) between 1 and 4000),
  evidence_url text check(length(evidence_url)<=2048 and evidence_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
  due_on date,
  created_at timestamptz not null default now(),
  foreign key(user_id,project_id) references public.portfolio_projects(user_id,id)
);

create table public.job_applications (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  company text not null check(length(btrim(company)) between 1 and 200),
  role text not null check(length(btrim(role)) between 1 and 200),
  location text check(length(location)<=200),
  source_url text check(length(source_url)<=2048 and source_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
  description text not null check(length(btrim(description)) between 1 and 8000),
  must_have text,
  preferred text,
  created_at timestamptz not null default now(),
  unique(user_id,id),
  check(length(must_have)<=4000 and length(preferred)<=4000)
);
create table public.application_updates (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  application_id uuid not null,
  stage text not null check(stage in ('saved','applied','screening','interview','offer','rejected','withdrawn')),
  event_on date not null,
  next_action text not null check(length(btrim(next_action)) between 1 and 1000),
  follow_up_on date,
  feedback text check(length(feedback)<=4000),
  created_at timestamptz not null default now(),
  foreign key(user_id,application_id) references public.job_applications(user_id,id)
);
create table public.interview_records (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  application_id uuid,
  practiced_on date not null,
  area text not null check(length(btrim(area)) between 1 and 200),
  question text not null check(length(btrim(question)) between 1 and 4000),
  response text not null check(length(btrim(response)) between 1 and 4000),
  feedback text not null check(length(btrim(feedback)) between 1 and 4000),
  next_practice text not null check(length(btrim(next_practice)) between 1 and 1000),
  created_at timestamptz not null default now(),
  foreign key(user_id,application_id) references public.job_applications(user_id,id)
);
create table public.period_reviews (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id),
  period_start date not null,
  period_end date not null check(period_end>=period_start and period_end-period_start<=366),
  reflection text not null check(length(btrim(reflection)) between 1 and 4000),
  blockers text not null check(length(btrim(blockers)) between 1 and 4000),
  priority_one text not null check(length(btrim(priority_one)) between 1 and 500),
  priority_two text check(length(priority_two)<=500),
  priority_three text check(length(priority_three)<=500),
  created_at timestamptz not null default now()
);

-- Immutable source records; corrections are new entries, not overwrites.
do $$ declare relation text;
begin
  foreach relation in array array['assessment_questions','assessment_attempts','assessment_evaluations','competency_events',
    'learning_mistakes','mistake_updates','portfolio_projects','project_updates','job_applications','application_updates',
    'interview_records','period_reviews'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated,service_role',relation);
    execute format('grant select on public.%I to authenticated',relation);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',relation);
    execute format('create index on public.%I(user_id,created_at,id)',relation);
  end loop;
  -- These rows are owner-entered evidence, not privileged calculated scores.
  foreach relation in array array['mistake_updates','portfolio_projects','project_updates','job_applications','application_updates',
    'interview_records','period_reviews'] loop
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',relation);
  end loop;
end $$;
grant insert(id,user_id,mistake_id,state,evidence) on public.mistake_updates to authenticated;
grant insert(id,user_id,title,problem,success_criteria,repository_url) on public.portfolio_projects to authenticated;
grant insert(id,user_id,project_id,state,milestone,details,evidence_url,due_on) on public.project_updates to authenticated;
grant insert(id,user_id,company,role,location,source_url,description,must_have,preferred) on public.job_applications to authenticated;
grant insert(id,user_id,application_id,stage,event_on,next_action,follow_up_on,feedback) on public.application_updates to authenticated;
grant insert(id,user_id,application_id,practiced_on,area,question,response,feedback,next_practice) on public.interview_records to authenticated;
grant insert(id,user_id,period_start,period_end,reflection,blockers,priority_one,priority_two,priority_three) on public.period_reviews to authenticated;
alter table careeros_private.assessment_solutions enable row level security;
revoke all on careeros_private.assessment_solutions from public,anon,authenticated,service_role;

-- All graded/evidence links use owner-scoped lookups. Identical request IDs
-- replay safely after a lost response; attempts cannot be rewritten.
create function public.create_assessment_question(p_id uuid,p_topic uuid,p_prompt text,p_grading text,p_solution text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.assessment_questions%rowtype;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.assessment_questions where id=p_id and user_id=uid;
  if found then
    if (existing.roadmap_topic_id,existing.prompt,existing.grading) is not distinct from (p_topic,btrim(p_prompt),p_grading)
      and exists(select 1 from careeros_private.assessment_solutions where user_id=uid and question_id=p_id and solution=btrim(p_solution)) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  if not exists(select 1 from public.roadmap_topics t join public.roadmap_versions v on v.id=t.version_id and v.user_id=t.user_id
      where t.id=p_topic and t.user_id=uid and v.status='published') then raise exception 'Published topic required' using errcode='22023'; end if;
  insert into public.assessment_questions(id,user_id,roadmap_topic_id,prompt,grading) values(p_id,uid,p_topic,btrim(p_prompt),p_grading);
  insert into careeros_private.assessment_solutions(user_id,question_id,solution) values(uid,p_id,btrim(p_solution));
  return p_id;
end $$;

create function public.submit_assessment_attempt(p_id uuid,p_question uuid,p_answer text,p_assistance text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.assessment_attempts%rowtype; grading_mode text; expected text;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.assessment_attempts where id=p_id and user_id=uid;
  if found then
    if (existing.question_id,existing.answer,existing.assistance) is not distinct from (p_question,btrim(p_answer),p_assistance) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  select q.grading,s.solution into grading_mode,expected from public.assessment_questions q
    join careeros_private.assessment_solutions s on s.question_id=q.id and s.user_id=q.user_id
    where q.user_id=uid and q.id=p_question;
  if not found then raise exception 'Question unavailable' using errcode='22023'; end if;
  insert into public.assessment_attempts(id,user_id,question_id,answer,assistance,matched)
    values(p_id,uid,p_question,btrim(p_answer),p_assistance,
      case when grading_mode='exact' then lower(btrim(p_answer))=lower(btrim(expected)) else null end);
  return p_id;
end $$;

create function public.read_assessment_feedback(p_attempt uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); feedback text;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  select s.solution into feedback from public.assessment_attempts a join careeros_private.assessment_solutions s
    on s.user_id=a.user_id and s.question_id=a.question_id where a.user_id=uid and a.id=p_attempt;
  if not found then raise exception 'Submit an attempt first' using errcode='22023'; end if;
  return feedback;
end $$;

create function public.evaluate_assessment_attempt(p_id uuid,p_attempt uuid,p_passed boolean,p_evidence text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.assessment_evaluations%rowtype;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.assessment_evaluations where user_id=uid and attempt_id=p_attempt;
  if found then
    if (existing.id,existing.passed,existing.evidence) is not distinct from (p_id,p_passed,btrim(p_evidence)) then return p_id; end if;
    raise exception 'Evaluation already recorded' using errcode='40001';
  end if;
  if not exists(select 1 from public.assessment_attempts a where a.user_id=uid and a.id=p_attempt and a.matched is null)
    then raise exception 'Only rubric attempts need manual evaluation' using errcode='22023'; end if;
  insert into public.assessment_evaluations(id,user_id,attempt_id,passed,evidence) values(p_id,uid,p_attempt,p_passed,btrim(p_evidence));
  return p_id;
end $$;

create function public.record_competency(p_id uuid,p_topic uuid,p_level smallint,p_attempt uuid,p_session uuid,p_rationale text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.competency_events%rowtype;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.competency_events where user_id=uid and id=p_id;
  if found then
    if (existing.roadmap_topic_id,existing.level,existing.attempt_id,existing.session_id,existing.rationale)
        is not distinct from (p_topic,p_level,p_attempt,p_session,btrim(p_rationale)) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  if p_level is null or p_level not between 0 and 5 or num_nonnulls(p_attempt,p_session)<>1
    then raise exception 'One evidence source is required' using errcode='22023'; end if;
  if p_attempt is not null and not exists(
    select 1 from public.assessment_attempts a join public.assessment_questions q on q.user_id=a.user_id and q.id=a.question_id
    left join public.assessment_evaluations e on e.user_id=a.user_id and e.attempt_id=a.id
    where a.user_id=uid and a.id=p_attempt and q.roadmap_topic_id=p_topic
      and (p_level=0 or coalesce(a.matched,e.passed,false))
      and (p_level<3 or a.assistance='independent')
  ) then raise exception 'Qualifying attempt required' using errcode='22023'; end if;
  if p_session is not null and not exists(
    select 1 from public.study_sessions s where s.user_id=uid and s.id=p_session and s.roadmap_topic_id=p_topic
      and length(btrim(coalesce(s.evidence,'')))>0 and (p_level<3 or s.assistance='independent')
  ) then raise exception 'Qualifying study evidence required' using errcode='22023'; end if;
  -- L4/L5 require practical evidence from a real study session, not a quiz result.
  if p_level>=4 and p_session is null then raise exception 'Practical session evidence required' using errcode='22023'; end if;
  insert into public.competency_events(id,user_id,roadmap_topic_id,level,attempt_id,session_id,rationale)
    values(p_id,uid,p_topic,p_level,p_attempt,p_session,btrim(p_rationale));
  return p_id;
end $$;

create function public.record_learning_mistake(p_id uuid,p_topic uuid,p_attempt uuid,p_summary text,p_root_cause text,p_action text,p_reassess_on date)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.learning_mistakes%rowtype;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.learning_mistakes where user_id=uid and id=p_id;
  if found then
    if (existing.roadmap_topic_id,existing.attempt_id,existing.summary,existing.root_cause,existing.corrective_action,existing.reassess_on)
      is not distinct from (p_topic,p_attempt,btrim(p_summary),btrim(p_root_cause),btrim(p_action),p_reassess_on) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  if p_attempt is not null and not exists(select 1 from public.assessment_attempts a join public.assessment_questions q
    on q.user_id=a.user_id and q.id=a.question_id where a.user_id=uid and a.id=p_attempt and q.roadmap_topic_id=p_topic)
    then raise exception 'Attempt does not match topic' using errcode='22023'; end if;
  insert into public.learning_mistakes(id,user_id,roadmap_topic_id,attempt_id,summary,root_cause,corrective_action,reassess_on)
    values(p_id,uid,p_topic,p_attempt,btrim(p_summary),btrim(p_root_cause),btrim(p_action),p_reassess_on);
  return p_id;
end $$;

revoke all on function public.create_assessment_question(uuid,uuid,text,text,text),public.submit_assessment_attempt(uuid,uuid,text,text),
  public.read_assessment_feedback(uuid),public.evaluate_assessment_attempt(uuid,uuid,boolean,text),
  public.record_competency(uuid,uuid,smallint,uuid,uuid,text),public.record_learning_mistake(uuid,uuid,uuid,text,text,text,date)
  from public,anon,authenticated,service_role;
grant execute on function public.create_assessment_question(uuid,uuid,text,text,text),public.submit_assessment_attempt(uuid,uuid,text,text),
  public.read_assessment_feedback(uuid),public.evaluate_assessment_attempt(uuid,uuid,boolean,text),
  public.record_competency(uuid,uuid,smallint,uuid,uuid,text),public.record_learning_mistake(uuid,uuid,uuid,text,text,text,date)
  to authenticated;
commit;
