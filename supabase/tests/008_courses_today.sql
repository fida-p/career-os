-- Disposable databases only. Synthetic owner and curriculum.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
set local timezone='UTC';
do $$ begin
  if exists(select 1 from careeros_private.owner_registry) or exists(select 1 from public.profiles)
  then raise exception 'Use an empty test database'; end if;
end $$;
select plan(26);
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','course@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');

set local role anon;
select throws_ok($$select read_today()$$,'42501',null::text,'Anon dashboard denied');
select throws_ok($$select * from course_providers$$,'42501',null::text,'Anon catalog denied');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
insert into public.profiles default values;
select is(read_today()->>'timezone', null::text,'No assumed timezone');
update profiles set timezone='UTC';
select is(read_today()->'tasks','[]'::jsonb,'No fictional tasks');
select save_study_capacity_plan(current_date,240,array[90,90,90,90,90,90,90]);
select import_roadmap('{"schema_version":1,"request_id":"20000000-0000-4000-8000-000000000011",
 "roadmap":{"title":"Sample"},"stages":[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module",
 "topics":[{"key":"a","title":"Alpha","prerequisites":[],"objectives":[{"key":"one","title":"One","description":"Explain."}]},
 {"key":"b","title":"Beta","prerequisites":["a"],"objectives":[{"key":"two","title":"Two","description":"Show."}]}]}]}]}]}');
insert into course_providers(title,resource_type) values ('Source','Book');
insert into courses(title,provider_id,kind) select 'Course',id,'course' from course_providers;
select add_course_content((select id from courses),gen_random_uuid());
update course_versions set status='in progress',deadline=current_date+1;
select is(read_today()#>>'{courses,0,title}','Course','Active course is visible');
select is(read_today()#>>'{deadlines,0,deadline}',(current_date+1)::text,'Enrollment deadline is surfaced');
select throws_ok($$select add_course_content(course_id,id,gen_random_uuid(),'Bad','lab',p_topics=>array[gen_random_uuid()]) from course_versions$$,'22023',null::text,'Invalid mapping rejected');
select is((select count(*) from course_activities),0::bigint,'Invalid mapping rolls back lesson');
select add_course_content(course_id,id,gen_random_uuid(),'First','lab',
 p_topics=>array[(select id from roadmap_topics where title='Alpha')]) from course_versions;
select add_course_content(course_id,id,gen_random_uuid(),'Second','reading',
 p_objectives=>array[(select id from roadmap_objectives where title='Two')]) from course_versions;

create function pg_temp.schedule(n int) returns uuid language sql as $$
 select save_study_task(gen_random_uuid(),0,title,'course',current_date,30,'scheduled',p_activity_id=>id)
 from public.course_activities where position=n
$$;
select throws_ok($$select pg_temp.schedule(2)$$,'23514',null::text,'Blocked course activity cannot bypass prerequisite');
select lives_ok($$select pg_temp.schedule(1)$$,'Schedule eligible lesson');
select throws_ok($$select pg_temp.schedule(1)$$,'23505',null::text,'Duplicate open schedule refused');
select throws_ok($$insert into course_completions default values$$,'42501',null::text,'No direct completion');
select throws_ok($$update course_activities set title='Rewrite'$$,'42501',null::text,'Published activity cannot be rewritten');
select log_study_session(gen_random_uuid(),id,null,null,current_date,20,'guided','Source','Worked',null,null,true,revision)
 from study_tasks;
select is((select count(*) from course_completions),1::bigint,'Completion linked to session');
select is((select status from study_tasks),'completed','Task closed');
select is(jsonb_array_length(read_today()->'reviews'),1,'One due topic');
select is((select sum((d->>'planned')::int) from jsonb_array_elements(read_today()->'week') d),30::bigint,'Planned once');
select is((select sum((d->>'actual')::int) from jsonb_array_elements(read_today()->'week') d),20::bigint,'Actual once');
select lives_ok($$select pg_temp.schedule(2)$$,'Completed lesson satisfies mapped prerequisite');
select add_course_content((select id from courses),gen_random_uuid());
select is((select v.version_number from course_completions c join course_activities a on a.id=c.activity_id
  join course_versions v on v.id=a.version_id),1,'Completion stays on original structure');
select throws_ok($$insert into course_subscriptions(provider_id,title,cost) select id,'Plan',1 from course_providers$$,
 '23514',null::text,'Known costs require currency');
select throws_ok($$insert into course_opportunities(provider_id,title,url) select id,'Bad','javascript:bad' from course_providers$$,
 '23514',null::text,'Only web URLs accepted');
update course_providers set archived=true;
select is((select count(*) from courses),1::bigint,'Provider archive retains course');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select is((select count(*) from courses),0::bigint,'Other account sees no courses');
select throws_ok($$select read_today()$$,'42501',null::text,'Other account cannot read dashboard');
select throws_ok($$select add_course_content(gen_random_uuid(),gen_random_uuid())$$,'42501',null::text,'Other account cannot create version');
select * from finish();
rollback;
