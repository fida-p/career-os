-- Synthetic owner, local disposable database only.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
set local timezone='UTC';
do $$ begin
  if exists (select from careeros_private.owner_registry) or exists (select from public.profiles)
    then raise exception 'Only run in an empty disposable database'; end if;
end $$;
select plan(43);

insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','learning@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id,timezone) values ('10000000-0000-4000-8000-000000000001','UTC');
create function public.test_log(n integer, mins integer default 20, finished boolean default true, obj text default 'A', d date default current_date-30, expected integer default 1)
returns uuid language sql security invoker set search_path='' as $$
  select public.log_study_session(('40000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
    (select id from public.study_tasks),(select id from public.roadmap_topics where position=1),
    (select objective_id from public.roadmap_objectives where title=obj),d,mins,'guided','Practice','Explained','Note','Link',finished,expected)
$$;
create function public.test_recall(n integer, rev integer, rating text, offset_days integer, manual date default null, reason text default null)
returns uuid language sql security invoker set search_path='' as $$
  select public.record_review(('50000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
    (select id from public.review_items),rev,rating,current_date-30+offset_days,'Reflection',manual,reason)
$$;
set local role anon;
select throws_ok($$select * from public.study_sessions$$,'42501',null::text,'Anonymous cannot read sessions');
select throws_ok($$select public.record_review(null,null,null,null,null,null,null,null)$$,'42501',null::text,'Anonymous cannot review');
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select throws_ok($$select public.test_log(1)$$,'42501',null::text,'Non-owner cannot log');
select throws_ok($$select public.test_recall(1,0,'strong',0)$$,'42501',null::text,'Non-owner cannot review');
select throws_ok($$select public.append_study_note(null,null,null,null,'Note')$$,'42501',null::text,'Non-owner cannot save note');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select throws_ok($$select careeros_private.start_review(null,null,null)$$,'42501',null::text,'No direct private helper access');
select public.save_study_capacity_plan(current_date,60,array[60,60,60,60,60,60,60]);
select public.import_roadmap('{"request_id":"20000000-0000-4000-8000-000000000001","schema_version":1,
  "roadmap":{"title":"Sample"},"stages":[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module","topics":[
    {"key":"a","title":"First","prerequisites":[],"objectives":[{"key":"c","title":"A","description":"Explain."}]},
    {"key":"b","title":"Next","prerequisites":["a"],"objectives":[{"key":"d","title":"B","description":"Try."}]}
  ]}]}]}]}');
select public.save_study_task(gen_random_uuid(),0,'Learning','learning',current_date,30,'scheduled',
  p_roadmap_topic_id=>(select id from public.roadmap_topics where position=1));
select throws_ok($$select public.test_log(1,0)$$,'23514',null::text,'Reject invalid minutes');
select throws_ok($$select public.test_log(1,20,true,'B')$$,'22023',null::text,'Objective must belong to topic');
select throws_ok($$select public.test_log(1,20,true,'A',current_date+1)$$,'22023',null::text,'Future sessions denied');
select is((select status from public.study_tasks),'scheduled','No partial completion');
select throws_ok($$select public.test_log(1,expected=>null)$$,'40001',null::text,'Linked sessions require a revision');
select throws_ok($$select public.test_log(1,expected=>2)$$,'40001',null::text,'Reject a mismatched task revision');
select is((select count(*) from public.study_sessions),0::bigint,'Revision conflicts leave no session');
select lives_ok($$select public.test_log(1)$$,'Session and task saved');
select lives_ok($$select public.test_log(1)$$,'Retry after task completion succeeds');
select throws_ok($$select public.test_log(1,21)$$,'22023',null::text,'Retry payload cannot change');
select is((select sum(minutes) from public.study_sessions),20::bigint,'Actual minutes count once');
select is((select estimated_minutes from public.study_tasks),30,'Planned minutes separate');
select is((select status from public.study_tasks),'completed','Explicit task completion');
select is((select due_date from public.review_items),current_date-30,'Initial due date equals actual learning date');
select lives_ok($$select public.test_recall(1,0,'strong',0)$$,'Same-day review');
select is((select due_date from public.review_items),current_date-29,'Next due at day 1');
select lives_ok($$select public.test_recall(1,0,'strong',0)$$,'Safe retry');
select throws_ok($$select public.test_recall(2,0,'strong',1)$$,'40001',null::text,'Stale submission denied');
select public.test_recall(2,1,'strong',1);
select is((select due_date from public.review_items),current_date-27,'Day 1 to day 3');
select public.test_recall(3,2,'strong',5);
select is((select due_date from public.review_items),current_date-21,'Late success on day 5 to day 9');
select public.test_recall(4,3,'partial',9);
select is((select due_date from public.review_items),current_date-18,'Partial recall shortens interval');
select public.test_recall(5,4,'failed',12);
select is((select due_date from public.review_items where corrective),current_date-17,'Failed recall requires next-day corrective practice');
select throws_ok($$select public.test_recall(6,5,'override',null,current_date,' ')$$,'22023',null::text,'Manual date needs reason');
select public.test_recall(6,5,'override',null,current_date+4,'Travel');
select is((select due_date from public.review_items),current_date+4,'Manual date stored');
select is((select count(*) from public.review_attempts),6::bigint,'All attempts and date changes retained once');
select public.log_study_session(gen_random_uuid(),null,(select id from public.roadmap_topics where position=1),
  null,current_date,10,'independent','Book','Practice',null,null,false,null);
select is((select due_date from public.review_items),current_date+4,'Later session keeps single outstanding review');
select public.append_study_note(gen_random_uuid(),(select id from public.roadmap_topics where position=1),null,null,'First draft');
select public.append_study_note(gen_random_uuid(),(select id from public.roadmap_topics where position=1),null,(select id from public.study_notes),'Revised draft');
select throws_ok($$select public.append_study_note(gen_random_uuid(),(select id from public.roadmap_topics where position=1),
  null,(select id from public.study_notes where previous_id is null),'Stale update')$$,'23505',null::text,'Reject conflicting draft update');
select public.append_study_note(gen_random_uuid(),null,(select id from public.study_sessions where completed_task),null,'Corrected link');
select is((select count(*) from public.study_notes),3::bigint,'Draft history and correction retained');
select is((select evidence from public.study_sessions where completed_task),'Link','Original evidence unaffected');
select throws_ok($$delete from public.study_sessions$$,'42501',null::text,'No client deletion');
select throws_ok($$update public.review_items set step=7$$,'42501',null::text,'No direct review update');
select throws_ok($$update public.study_notes set body='Rewrite'$$,'42501',null::text,'No note rewrite');
select throws_ok($$delete from public.review_attempts$$,'42501',null::text,'No direct attempt deletion');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select is((select count(*) from public.study_sessions),0::bigint,'Non-owner sees no sessions');
select is((select count(*) from public.study_notes),0::bigint,'Non-owner sees no notes');
select is((select count(*) from public.review_items),0::bigint,'Non-owner sees no reviews');
select is((select count(*) from public.review_attempts),0::bigint,'Non-owner sees no attempts');
reset role;
select * from finish();
rollback;
