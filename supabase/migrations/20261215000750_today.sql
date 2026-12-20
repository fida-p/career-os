-- One consistent read across the local day, week, curriculum and courses.
-- Use invoker privileges so every source table still enforces its own RLS.
begin;
create function public.read_today() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
  uid uuid := auth.uid();
  zone text;
  today date;
  monday date;
begin
  if uid is null or not careeros_private.is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  select timezone into zone from public.profiles where user_id=uid;
  if not found then raise exception 'Owner profile required' using errcode='42501'; end if;
  if zone is null then return jsonb_build_object('timezone',null); end if;
  today := (now() at time zone zone)::date;
  monday := today + 1 - extract(isodow from today)::int;
  return (
    with days as (
      select monday+i as day, i+1 weekday from generate_series(0,6) as d(i)
    ), week as (
      select d.day, a.available_minutes as budget, p.weekly_capacity_minutes as cap,
        coalesce((select sum(t.estimated_minutes) from public.study_tasks t
          where t.user_id=uid and t.scheduled_date=d.day and t.status in ('scheduled','completed')),0) as planned,
        coalesce((select sum(s.minutes) from public.study_sessions s
          where s.user_id=uid and s.studied_on=d.day),0) as actual
      from days d left join lateral (
        select id,weekly_capacity_minutes from public.study_capacity_plans
          where user_id=uid and effective_from<=d.day order by effective_from desc limit 1
      ) p on true
      left join public.daily_availability a on a.user_id=uid and a.plan_id=p.id and a.weekday=d.weekday
        and (select count(*) from public.daily_availability b where b.user_id=uid and b.plan_id=p.id)=7
    ), tasks as (
      select t.id,t.title,t.status,t.kind,t.project,t.estimated_minutes,t.deadline,r.title as topic,
        t.override_reason is not null as overridden
      from public.study_tasks t left join public.roadmap_topics r on r.id=t.roadmap_topic_id and r.user_id=uid
      where t.user_id=uid and t.scheduled_date=today and t.status<>'cancelled'
    ), reviews as (
      select i.id,i.due_date,i.corrective,r.title from public.review_items i
        join public.roadmap_topics r on r.id=i.roadmap_topic_id and r.user_id=uid
        where i.user_id=uid and i.due_date<=today
    ), courses as (
      select v.id,v.course_id,c.title,v.status,v.deadline,v.version_number
        from public.course_versions v join public.courses c on c.id=v.course_id and c.user_id=uid
        where v.user_id=uid and not c.archived and v.status in ('planned','enrolled','in progress')
    ), deadlines as (
      select title,deadline,'#plan/'||id as href from public.study_tasks
        where user_id=uid and status in ('scheduled','deferred') and deadline is not null
      union all select title,target_date,'#settings' from public.goals
        where user_id=uid and status='active' and target_date is not null
      union all select title,deadline,'#learn/courses/'||course_id||'/'||id from courses where deadline is not null
      order by 2,1 limit 5
    ), recent as (
      select id,studied_on,minutes,outcome,roadmap_topic_id from public.study_sessions
        where user_id=uid order by studied_on desc,created_at desc limit 3
    )
    select jsonb_build_object(
      'timezone',zone,'today',today,
      'active',(select v.title from public.roadmap_enrollments e join public.roadmap_versions v
        on e.version_id=v.id and v.user_id=uid where e.user_id=uid and e.status='active'),
      'week',(select jsonb_agg(week order by day) from week),
      'tasks',coalesce((select jsonb_agg(tasks order by deadline nulls last,title,id) from tasks),'[]'),
      'reviews',coalesce((select jsonb_agg(reviews order by due_date,title,id) from reviews),'[]'),
      'deadlines',coalesce((select jsonb_agg(deadlines order by deadline,title) from deadlines),'[]'),
      'courses',coalesce((select jsonb_agg(courses order by deadline nulls last,title) from courses),'[]'),
      'recent',coalesce((select jsonb_agg(recent) from recent),'[]')
    )
  );
end $$;
revoke all on function public.read_today() from public,anon,authenticated,service_role;
grant execute on function public.read_today() to authenticated;
commit;
