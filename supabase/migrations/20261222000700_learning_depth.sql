-- Objective evidence, explicit lifecycle decisions, course weighting and source checks.
begin;
create table public.objective_competency_events (
 id uuid primary key,user_id uuid not null references public.profiles(user_id),roadmap_topic_id uuid not null,
 objective_id uuid not null,session_id uuid not null,level smallint not null check(level between 0 and 5),
 rationale text not null check(length(btrim(rationale)) between 1 and 4000),created_at timestamptz not null default now(),
 foreign key(user_id,roadmap_topic_id,objective_id) references public.roadmap_objectives(user_id,roadmap_topic_id,objective_id),
 foreign key(user_id,session_id) references public.study_sessions(user_id,id)
);
create table public.learning_stage_events (
 id uuid primary key,user_id uuid not null references public.profiles(user_id),roadmap_topic_id uuid not null,
 stage text not null check(stage in ('baseline','prerequisite check','conceptual learning','guided practice','independent implementation','practical application','evaluation','gap correction','revision','competency review','retention','advanced progression')),
 movement text not null check(movement in ('progression','diagnostic skip','re-entry')),
 session_id uuid,attempt_id uuid,
 rationale text not null check(length(btrim(rationale)) between 1 and 4000),created_at timestamptz not null default now(),
 check(num_nonnulls(session_id,attempt_id)=1),
 foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id),
 foreign key(user_id,session_id) references public.study_sessions(user_id,id),
 foreign key(user_id,attempt_id) references public.assessment_attempts(user_id,id)
);
create table public.course_activity_weights (
 id uuid primary key,user_id uuid not null references public.profiles(user_id),activity_id uuid not null,
 weight integer not null check(weight between 1 and 100), rationale text not null check(length(btrim(rationale)) between 1 and 1000),
 created_at timestamptz not null default now(),
 foreign key(user_id,activity_id) references public.course_activities(user_id,id)
);
create unique index course_opportunities_owner_id on public.course_opportunities(user_id,id);
create table public.opportunity_checks (
 id uuid primary key,user_id uuid not null references public.profiles(user_id),opportunity_id uuid not null,
 checked_on date not null,verification text not null check(verification in ('unverified','verified','outdated','unavailable')),
 learning_cost text check(length(learning_cost)<=500),certificate_cost text check(length(certificate_cost)<=500),exam_cost text check(length(exam_cost)<=500),
 deadline date,source_url text not null check(length(source_url)<=2048 and source_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
 notes text not null check(length(btrim(notes)) between 1 and 2000),created_at timestamptz not null default now(),
 foreign key(user_id,opportunity_id) references public.course_opportunities(user_id,id)
);
do $$ declare rel text;
begin
 foreach rel in array array['objective_competency_events','learning_stage_events','course_activity_weights','opportunity_checks'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',rel);
  execute format('grant select on public.%I to authenticated',rel);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',rel);
  execute format('create index on public.%I(user_id,created_at,id)',rel);
 end loop;
 foreach rel in array array['course_activity_weights','opportunity_checks'] loop
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',rel);
 end loop;
end $$;
grant insert(id,user_id,activity_id,weight,rationale) on public.course_activity_weights to authenticated;
grant insert(id,user_id,opportunity_id,checked_on,verification,learning_cost,certificate_cost,exam_cost,deadline,source_url,notes) on public.opportunity_checks to authenticated;
create function public.record_objective_competency(p_id uuid,p_topic uuid,p_objective uuid,p_session uuid,p_level smallint,p_rationale text) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.objective_competency_events%rowtype;
begin
 if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
 perform 1 from public.profiles where user_id=uid for update;
 select * into existing from public.objective_competency_events where user_id=uid and id=p_id;
 if found then
  if (existing.roadmap_topic_id,existing.objective_id,existing.session_id,existing.level,existing.rationale) is not distinct from (p_topic,p_objective,p_session,p_level,btrim(p_rationale)) then return p_id; end if;
  raise exception 'Request changed' using errcode='40001';
 end if;
 if p_level is null or p_level not between 0 and 5 or not exists(select 1 from public.study_sessions s where s.user_id=uid and s.id=p_session
    and s.roadmap_topic_id=p_topic and s.objective_id=p_objective and length(btrim(coalesce(s.evidence,'')))>0
    and (p_level<3 or s.assistance='independent')) then raise exception 'Matching objective evidence required' using errcode='22023'; end if;
 insert into public.objective_competency_events(id,user_id,roadmap_topic_id,objective_id,session_id,level,rationale)
 values(p_id,uid,p_topic,p_objective,p_session,p_level,btrim(p_rationale));
 return p_id;
end $$;
create function public.record_learning_stage(p_id uuid,p_topic uuid,p_stage text,p_movement text,p_session uuid,p_attempt uuid,p_rationale text) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.learning_stage_events%rowtype;
begin
 if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
 perform 1 from public.profiles where user_id=uid for update;
 select * into existing from public.learning_stage_events where user_id=uid and id=p_id;
 if found then
  if (existing.roadmap_topic_id,existing.stage,existing.movement,existing.session_id,existing.attempt_id,existing.rationale)
   is not distinct from (p_topic,p_stage,p_movement,p_session,p_attempt,btrim(p_rationale)) then return p_id; end if;
  raise exception 'Request changed' using errcode='40001';
 end if;
 if num_nonnulls(p_session,p_attempt)<>1 then raise exception 'Choose one evidence source' using errcode='22023'; end if;
 if p_session is not null and (p_movement='diagnostic skip' or not exists(select 1 from public.study_sessions where user_id=uid and id=p_session and roadmap_topic_id=p_topic)) then raise exception 'Matching session required; diagnostic skip needs an independent successful assessment' using errcode='22023'; end if;
 if p_attempt is not null and not exists(select 1 from public.assessment_attempts a join public.assessment_questions q on q.user_id=a.user_id and q.id=a.question_id
  left join public.assessment_evaluations e on e.user_id=a.user_id and e.attempt_id=a.id where a.user_id=uid and a.id=p_attempt and q.roadmap_topic_id=p_topic
  and (p_movement<>'diagnostic skip' or (a.assistance='independent' and coalesce(a.matched,e.passed,false)))) then raise exception 'Matching assessment required; diagnostic skip needs an independent success' using errcode='22023'; end if;
 insert into public.learning_stage_events(id,user_id,roadmap_topic_id,stage,movement,session_id,attempt_id,rationale)
 values(p_id,uid,p_topic,p_stage,p_movement,p_session,p_attempt,btrim(p_rationale));
 return p_id;
end $$;
revoke all on function public.record_objective_competency(uuid,uuid,uuid,uuid,smallint,text),public.record_learning_stage(uuid,uuid,text,text,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.record_objective_competency(uuid,uuid,uuid,uuid,smallint,text),public.record_learning_stage(uuid,uuid,text,text,uuid,uuid,text) to authenticated;
commit;
