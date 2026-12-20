-- Synthetic data only, for empty disposable databases.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
set local timezone='UTC';
do $$ begin
  if exists (select 1 from careeros_private.owner_registry) or exists (select 1 from public.profiles)
  then raise exception 'Only run in an empty disposable database'; end if;
end $$;
select plan(23);
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','plan@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id,timezone) values ('10000000-0000-4000-8000-000000000001','UTC');
create function public.test_plan(n int, rev int, state text, minutes int, pos int default null, reason text default null, day_offset int default 0)
returns uuid language sql security invoker set search_path='' as $$
  select public.save_study_task(('40000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,rev,'Task','learning',
    current_date + 8 - extract(isodow from current_date)::int + day_offset,minutes,state,
    p_roadmap_topic_id=>(select id from public.roadmap_topics where position=pos),p_override_reason=>reason)
$$;
set local role anon;
select throws_ok($$select * from public.study_tasks$$,'42501',null::text,'No anonymous tasks');
select throws_ok($$select public.save_study_task(gen_random_uuid(),0,'Task','learning',current_date,10,'scheduled')$$,'42501',null::text,'No anonymous scheduling');
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select throws_ok($$select public.test_plan(1,0,'scheduled',30)$$,'42501',null::text,'Non-owner cannot schedule');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select throws_ok($$select public.test_plan(1,0,'scheduled',30)$$,'23514','Capacity missing','Requires a plan');
select public.save_study_capacity_plan(current_date,60,array[45,45,45,45,45,45,45]);
select public.import_roadmap('{"request_id":"20000000-0000-4000-8000-000000000001","schema_version":1,
  "roadmap":{"title":"Sample"},"stages":[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module","topics":[
    {"key":"a","title":"First","prerequisites":[],"objectives":[{"key":"c","title":"C","description":"Explain."}]},
    {"key":"b","title":"Next","prerequisites":["a"],"objectives":[{"key":"d","title":"D","description":"Try."}]}
  ]}]}]}]}');
select throws_ok($$select public.test_plan(1,0,'scheduled',30,2,'  ')$$,'23514','Prerequisite requires override','Blocked without reason');
select lives_ok($$select public.test_plan(1,0,'scheduled',30,2,'Prior practice')$$,'Override permitted');
select is((select snapshot->>'override_reason' from public.study_task_history),'Prior practice','Override retained');
select throws_ok($$select public.test_plan(2,0,'scheduled',20)$$,'23514','Daily capacity exceeded','Daily cap');
select throws_ok($$select public.test_plan(2,0,'scheduled',40,null,null,1)$$,'23514','Weekly capacity exceeded','Weekly cap');
select throws_ok($$select public.test_plan(2,0,'completed',20)$$,'22023',null::text,'Cannot create already completed task');
select throws_ok($$update public.study_tasks set status='completed'$$,'42501',null::text,'No direct update');
select throws_ok($$delete from public.study_task_history$$,'42501',null::text,'No direct history deletion');
select lives_ok($$select public.test_plan(1,1,'deferred',30,2,'Prior practice')$$,'Defer retains details');
select lives_ok($$select public.test_plan(2,0,'scheduled',30,1)$$,'Deferral frees capacity');
select throws_ok($$select public.test_plan(2,1,'completed',35,1)$$,'22023',null::text,'Completion cannot change estimate');
select lives_ok($$select public.test_plan(2,1,'completed',30,1)$$,'Complete prerequisite task');
select lives_ok($$select public.test_plan(1,2,'scheduled',20,2,null,1)$$,'Reschedule after prerequisite');
select throws_ok($$select public.test_plan(1,2,'scheduled',21,2,null,1)$$,'40001',null::text,'Stale revision rejected');
select lives_ok($$select public.test_plan(1,3,'cancelled',20,2,null,1)$$,'Cancel');
select is((select count(*) from public.study_task_history),6::bigint,'History counts successful writes only');
select throws_ok($$select public.test_plan(1,4,'scheduled',10)$$,'55000',null::text,'Cancellation retains original record');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select is((select count(*) from public.study_tasks),0::bigint,'Non-owner sees no tasks');
select is((select count(*) from public.study_task_history),0::bigint,'Non-owner sees no history');
reset role;
select * from finish();
rollback;
