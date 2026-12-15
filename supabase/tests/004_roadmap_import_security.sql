-- Disposable CI database only. All synthetic records and test helpers roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, pg_catalog;
do $$ begin
  if exists (select 1 from careeros_private.owner_registry)
    or exists (select 1 from public.profiles)
    or exists (select 1 from public.roadmaps)
    or exists (select 1 from careeros_private.roadmap_import_receipts) then
    raise exception 'Refusing to test against nonempty application data';
  end if;
end $$;
select plan(89);

insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','import-owner@example.invalid'),('10000000-0000-4000-8000-000000000002','import-other@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
-- Deliberate inaccessible fixtures; no other-owner version to confuse owner counts.
insert into public.roadmaps(id,user_id,title) values ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Other roadmap');
insert into public.topics(id,user_id,title) values ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Other topic');
insert into public.learning_objectives(id,user_id,topic_id,title) values ('30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Other objective');
create function public.test_011b_document(p_request uuid) returns jsonb
language sql immutable security invoker set search_path = '' as $$
  select pg_catalog.jsonb_set($fixture${"schema_version":1,"request_id":"ad4a61b1-7dd0-4ed2-9b87-f2b346d691af","roadmap":{"title":"Sample learning curriculum","description":"Synthetic example only; not personal learning data."},"stages":[{"title":"Foundation","phases":[{"title":"First steps","modules":[{"title":"Structured practice","topics":[{"key":"topic-basics","title":"Basic concepts","difficulty":"beginner","estimated_minutes":60,"priority":3,"target_level":2,"prerequisites":[],"objectives":[{"key":"objective-explain","title":"Explain a concept","description":"Explain the concept in your own words.","rubric":"Provide an accurate explanation and a simple example.","target_level":2}]},{"key":"topic-application","title":"Apply concepts","difficulty":"beginner","estimated_minutes":90,"prerequisites":["topic-basics"],"objectives":[{"key":"objective-apply","title":"Solve a small exercise","description":"Solve an unfamiliar exercise and describe the reasoning."}]}]}]}]}]}$fixture$::jsonb,'{request_id}',pg_catalog.to_jsonb(p_request));
$$;
create function public.test_011b_version_document() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare d jsonb := public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b0');
  r uuid; t0 uuid; t1 uuid; o0 uuid; o1 uuid;
begin
  select roadmap_id into strict r from public.roadmap_versions where version_number=1;
  select topic_id into strict t0 from public.roadmap_topics t join public.roadmap_versions v on v.id=t.version_id where v.version_number=1 and t.position=1;
  select topic_id into strict t1 from public.roadmap_topics t join public.roadmap_versions v on v.id=t.version_id where v.version_number=1 and t.position=2;
  select objective_id into strict o0 from public.roadmap_objectives where topic_id=t0 and version_id=(select id from public.roadmap_versions where version_number=1);
  select objective_id into strict o1 from public.roadmap_objectives where topic_id=t1 and version_id=(select id from public.roadmap_versions where version_number=1);
  d := pg_catalog.jsonb_set(d,'{roadmap}',pg_catalog.jsonb_build_object('title','Revised curriculum','existing_roadmap_id',r,'expected_latest_version',1));
  d := pg_catalog.jsonb_set(d,'{stages,0,phases,0,modules,0,topics,0,existing_topic_id}',pg_catalog.to_jsonb(t0));
  d := pg_catalog.jsonb_set(d,'{stages,0,phases,0,modules,0,topics,1,existing_topic_id}',pg_catalog.to_jsonb(t1));
  d := pg_catalog.jsonb_set(d,'{stages,0,phases,0,modules,0,topics,0,objectives,0,existing_objective_id}',pg_catalog.to_jsonb(o0));
  d := pg_catalog.jsonb_set(d,'{stages,0,phases,0,modules,0,topics,1,objectives,0,existing_objective_id}',pg_catalog.to_jsonb(o1));
  d := pg_catalog.jsonb_set(d,'{stages,0,phases,0,modules,0,topics,0,objectives,0,description}',to_jsonb('Revised explanation criteria'::text));
  return d;
end; $$;

-- Test-only late failure: the receipt write happens AFTER publication.
create function public.test_011b_fail_receipt() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.request_id='ad4a61b1-7dd0-4ed2-9b87-f2b346d691b2'::uuid then raise exception 'Synthetic late failure' using errcode='22023'; end if;
  return new;
end; $$;
create trigger test_011b_late_failure before insert on careeros_private.roadmap_import_receipts
  for each row execute function public.test_011b_fail_receipt();
revoke all on function public.test_011b_document(uuid), public.test_011b_version_document(), public.test_011b_fail_receipt() from public,anon,authenticated,service_role;
grant execute on function public.test_011b_document(uuid), public.test_011b_version_document() to authenticated,anon;


-- API role permissions and initial validation.
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))$test$, '42501', null::text, 'Anonymous import denied');
select throws_ok($test$select * from careeros_private.roadmap_import_receipts$test$, '42501', null::text, 'Anonymous receipt read denied');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))$test$, '42501', null::text, 'Non-owner import denied');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select throws_ok($test$select * from careeros_private.roadmap_import_receipts$test$, '42501', null::text, 'Owner client cannot read private receipts');
select throws_ok($test$select careeros_private.validate_roadmap_import_shape(null)$test$, '42501', null::text, 'Internal validator not callable by client');
select throws_ok($test$insert into public.roadmaps(title) values ('Bypass')$test$, '42501', null::text, 'Direct client insert remains denied');
select throws_ok($test$select public.import_roadmap(null::jsonb)$test$, '22023', null::text, 'Null document rejected');
select throws_ok($test$select public.import_roadmap('[]'::jsonb)$test$, '22023', null::text, 'Non-object document rejected');
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid) || '{"user_id":"ignored"}'::jsonb)$test$, '22023', null::text, 'Unknown identity field rejected');
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid) || '{"schema_version":2}'::jsonb)$test$, '22023', null::text, 'Unsupported schema rejected');
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid) || '{"request_id":"not-uuid"}'::jsonb)$test$, '22023', null::text, 'Malformed request ID rejected');
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid) - 'stages')$test$, '22023', null::text, 'Missing required stages rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages}','[]'::jsonb))$test$, '22023', null::text, 'Empty stages rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,title}','" \t\n"'::jsonb))$test$, '22023', null::text, 'Blank title rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,title}','null'::jsonb))$test$, '22023', null::text, 'Null title rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,description}',to_jsonb(repeat('x',4001))))$test$, '22023', null::text, 'Oversize field rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,description}',to_jsonb(repeat('x',524288))))$test$, '22023', null::text, 'Oversize document rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,estimated_minutes}','"60"'::jsonb))$test$, '22023', null::text, 'Numeric string rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,estimated_minutes}','1.5'::jsonb))$test$, '22023', null::text, 'Fractional integer rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,priority}','6'::jsonb))$test$, '22023', null::text, 'Out of range priority rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,objectives,0,description}','""'::jsonb))$test$, '22023', null::text, 'Empty objective description rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,objectives}','[]'::jsonb))$test$, '22023', null::text, 'Topic without objectives rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,1,key}','"topic-basics"'::jsonb))$test$, '22023', null::text, 'Duplicate topic key rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,1,objectives,0,key}','"topic-basics"'::jsonb))$test$, '22023', null::text, 'Duplicate key across topic and objective rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,1,prerequisites}','["missing-topic"]'::jsonb))$test$, '22023', null::text, 'Missing prerequisite rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,1,prerequisites}','["topic-application"]'::jsonb))$test$, '22023', null::text, 'Self prerequisite rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,1,prerequisites}','["topic-basics","topic-basics"]'::jsonb))$test$, '22023', null::text, 'Duplicate prerequisite rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,prerequisites}','["topic-application"]'::jsonb))$test$, '22023', null::text, 'Cycle rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,existing_topic_id}','"30000000-0000-4000-8000-000000000002"'::jsonb))$test$, '22023', null::text, 'Other-owner topic mapping rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{stages,0,phases,0,modules,0,topics,0,objectives,0,existing_objective_id}','"30000000-0000-4000-8000-000000000003"'::jsonb))$test$, '22023', null::text, 'Existing objective without existing topic rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,existing_roadmap_id}','"30000000-0000-4000-8000-000000000001"'::jsonb))$test$, '22023', null::text, 'Existing roadmap without expected version rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1'::uuid),'{roadmap,existing_roadmap_id}','"30000000-0000-4000-8000-000000000001"'::jsonb),'{roadmap,expected_latest_version}','1'::jsonb))$test$, '22023', null::text, 'Other-owner roadmap mapping rejected');
select is((select count(*) from public.roadmaps), 0::bigint, 'Invalid requests leave no owner roadmap');
select is((select count(*) from public.topics), 0::bigint, 'Invalid requests leave no owner topic');
select is((select count(*) from public.roadmap_versions), 0::bigint, 'Invalid requests leave no version');

-- Successful new import and idempotent replay.
select is((select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))->>'replayed'), 'false'::text, 'New import succeeds');
select is((select count(*) from public.roadmaps), 1::bigint, 'public.roadmaps count is 1');
select is((select count(*) from public.roadmap_versions), 1::bigint, 'public.roadmap_versions count is 1');
select is((select count(*) from public.roadmap_stages), 1::bigint, 'public.roadmap_stages count is 1');
select is((select count(*) from public.roadmap_phases), 1::bigint, 'public.roadmap_phases count is 1');
select is((select count(*) from public.roadmap_modules), 1::bigint, 'public.roadmap_modules count is 1');
select is((select count(*) from public.topics), 2::bigint, 'public.topics count is 2');
select is((select count(*) from public.learning_objectives), 2::bigint, 'public.learning_objectives count is 2');
select is((select count(*) from public.roadmap_topics), 2::bigint, 'public.roadmap_topics count is 2');
select is((select count(*) from public.roadmap_objectives), 2::bigint, 'public.roadmap_objectives count is 2');
select is((select count(*) from public.topic_prerequisites), 1::bigint, 'public.topic_prerequisites count is 1');
select is((select count(*) from public.roadmap_enrollments), 0::bigint, 'No implicit activation');
select is((select status from public.roadmap_versions), 'published'::text, 'Version published');
select is((select version_number from public.roadmap_versions), 1, 'New version number is one');
select is((select title from public.roadmap_topics where position=2), 'Apply concepts'::text, 'Sibling order preserved');
select is((select estimated_minutes from public.roadmap_topics where position=1), 60, 'Optional numeric metadata preserved');
select is((select (select title from public.roadmap_topics where id=p.prerequisite_topic_id) from public.topic_prerequisites p), 'Basic concepts'::text, 'Prerequisite resolves to correct membership');
select is((select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))->>'replayed'), 'true'::text, 'Identical retry marked replayed');
select is((select (public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))->>'version_id')::uuid), (select id from public.roadmap_versions), 'Replay returns committed version ID');
select is((select count(*) from public.roadmap_versions), 1::bigint, 'Replay creates no duplicate version');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid),'{roadmap,title}','"Changed payload"'::jsonb))$test$, '22023', null::text, 'Changed payload with same request rejected');

-- Explicit mapping and version append.
select throws_ok($test$select public.import_roadmap(jsonb_set(jsonb_set(public.test_011b_version_document(),'{request_id}','"ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1"'::jsonb),'{stages,0,phases,0,modules,0,topics,1,existing_topic_id}',(select to_jsonb(topic_id) from public.roadmap_topics where position=1)))$test$, '22023', null::text, 'Duplicate existing topic mapping rejected');
select throws_ok($test$select public.import_roadmap(jsonb_set(jsonb_set(public.test_011b_version_document(),'{request_id}','"ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1"'::jsonb),'{stages,0,phases,0,modules,0,topics,0,objectives,0,existing_objective_id}',(select to_jsonb(o.objective_id) from public.roadmap_objectives o join public.roadmap_topics t on t.id=o.roadmap_topic_id where t.position=2)))$test$, '22023', null::text, 'Objective mapped to wrong topic rejected');
select is((select public.import_roadmap(public.test_011b_version_document())->>'version_number'), '2'::text, 'Append version succeeds');
select is((select count(*) from public.roadmaps), 1::bigint, 'Append retains library identity');
select is((select count(*) from public.roadmap_versions), 2::bigint, 'public.roadmap_versions count is 2');
select is((select count(*) from public.topics), 2::bigint, 'Explicit reuse retains topic catalog');
select is((select count(*) from public.learning_objectives), 2::bigint, 'Explicit reuse retains objective catalog');
select is((select count(*) from public.roadmap_topics), 4::bigint, 'public.roadmap_topics count is 4');
select is((select count(*) from public.roadmap_objectives), 4::bigint, 'public.roadmap_objectives count is 4');
select is((select count(*) from public.roadmap_enrollments), 0::bigint, 'Append does not activate');
select is((select title from public.roadmaps), 'Sample learning curriculum'::text, 'Library metadata unchanged');
select is((select o.description from public.roadmap_objectives o join public.roadmap_versions v on v.id=o.version_id where v.version_number=1 and o.title='Explain a concept'), 'Explain the concept in your own words.'::text, 'Version one objective unchanged');
select is((select o.description from public.roadmap_objectives o join public.roadmap_versions v on v.id=o.version_id where v.version_number=2 and o.title='Explain a concept'), 'Revised explanation criteria'::text, 'Version two snapshot updated');
select is((select public.import_roadmap(public.test_011b_version_document())->>'replayed'), 'true'::text, 'Version retry succeeds despite stale expected version');
select throws_ok($test$select public.import_roadmap(jsonb_set(public.test_011b_version_document(),'{request_id}','"ad4a61b1-7dd0-4ed2-9b87-f2b346d691b1"'::jsonb))$test$, '22023', null::text, 'Stale version with new request rejected');

-- A forced failure at receipt insertion rolls back even published rows.
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b2'::uuid))$test$, '22023', null::text, 'Late failure rolls back import');
select is((select count(*) from public.roadmaps), 1::bigint, 'Late failure leaves no library row');
select is((select count(*) from public.roadmap_versions), 2::bigint, 'Late failure leaves no version');
select is((select count(*) from public.topics), 2::bigint, 'Late failure leaves no stable topics');
select is((select count(*) from public.learning_objectives), 2::bigint, 'Late failure leaves no stable objectives');
select is((select count(*) from public.roadmap_topics), 4::bigint, 'Late failure leaves no membership');
select is((select count(*) from public.roadmap_objectives), 4::bigint, 'Late failure leaves no objective snapshot');
select is((select count(*) from public.topic_prerequisites), 2::bigint, 'Late failure leaves no edges');
reset role;
select is((select count(*) from careeros_private.roadmap_import_receipts), 2::bigint, 'Only committed imports have receipts');
select is((select count(*) from careeros_private.roadmap_import_receipts where request_id='ad4a61b1-7dd0-4ed2-9b87-f2b346d691b2'), 0::bigint, 'Failed request has no receipt');
select is((select count(*) from public.roadmaps where user_id='10000000-0000-4000-8000-000000000002'), 1::bigint, 'Other owner remains untouched');
drop trigger test_011b_late_failure on careeros_private.roadmap_import_receipts;
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select is((select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691b2'::uuid))->>'replayed'), 'false'::text, 'Failed request can be retried successfully');
select is((select count(*) from public.roadmaps), 2::bigint, 'New request creates independent roadmap even with same title');
select is((select count(*) from public.roadmap_versions), 3::bigint, 'public.roadmap_versions count is 3');
select is((select count(*) from public.topics), 4::bigint, 'New roadmap creates new identities without explicit mapping');
reset role;
select is((select count(*) from careeros_private.roadmap_import_receipts), 3::bigint, 'Retry creates exactly one receipt');
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select throws_ok($test$select public.import_roadmap(public.test_011b_document('ad4a61b1-7dd0-4ed2-9b87-f2b346d691af'::uuid))$test$, '42501', null::text, 'Non-owner cannot replay known owner request');
select is((select count(*) from public.roadmaps), 0::bigint, 'Non-owner still cannot read owner data');
reset role;
select * from finish();
rollback;
