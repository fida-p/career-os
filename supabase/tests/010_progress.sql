-- Synthetic records only. Roll back all writes.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
do $$ begin
  if exists(select 1 from careeros_private.owner_registry) or exists(select 1 from public.profiles) then
    raise exception 'Refusing to run in a provisioned workspace';
  end if;
end $$;
select plan(19);
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','other@example.invalid');
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id,timezone) values ('10000000-0000-4000-8000-000000000001','UTC'),('10000000-0000-4000-8000-000000000002','UTC');
set local role anon;
select throws_ok($$select * from public.assessment_questions$$,'42501',null::text,'Anonymous question access denied');
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select public.import_roadmap('{"schema_version":1,"request_id":"20000000-0000-4000-8000-000000000011","roadmap":{"title":"Sample"},"stages":[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module","topics":[{"key":"t","title":"Topic","prerequisites":[],"objectives":[{"key":"o","title":"Explain","description":"Explain it."}]}]}]}]}]}');
select public.set_roadmap_status((select id from public.roadmap_versions),'active',null,null);
select throws_ok($$select * from careeros_private.assessment_solutions$$,'42501',null::text,'No direct answers');
select throws_ok($$select public.read_assessment_feedback('30000000-0000-4000-8000-000000000002')$$,'22023',null::text,'Cannot reveal without attempt');
select is(public.create_assessment_question('30000000-0000-4000-8000-000000000001',(select id from public.roadmap_topics),'What is 2+2?','exact','4'),'30000000-0000-4000-8000-000000000001'::uuid,'Create exact question');
select is(public.submit_assessment_attempt('30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',' 4 ','independent'),'30000000-0000-4000-8000-000000000002'::uuid,'Submit answer');
select ok((select matched from public.assessment_attempts where id='30000000-0000-4000-8000-000000000002'),'Exact match');
select is(public.read_assessment_feedback('30000000-0000-4000-8000-000000000002'),'4','Feedback unlocked');
select is(public.submit_assessment_attempt('30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','4','independent'),'30000000-0000-4000-8000-000000000002'::uuid,'Replay same attempt');
select throws_ok($$select public.submit_assessment_attempt('30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','5','independent')$$,'40001',null::text,'Changed attempt rejected');
select throws_ok($$update public.assessment_attempts set matched=false$$,'42501',null::text,'Cannot rewrite grades');
select is(public.record_competency('30000000-0000-4000-8000-000000000003',(select id from public.roadmap_topics),3::smallint,'30000000-0000-4000-8000-000000000002',null,'Independent work'),'30000000-0000-4000-8000-000000000003'::uuid,'Evidence-linked decision');
select throws_ok($$select public.record_competency('30000000-0000-4000-8000-000000000004',(select id from public.roadmap_topics),4::smallint,'30000000-0000-4000-8000-000000000002',null,'Quiz only')$$,'22023',null::text,'L4 requires practical record');
select is(public.create_assessment_question('30000000-0000-4000-8000-000000000005',(select id from public.roadmap_topics),'Explain addition','rubric','Describe combining quantities'),'30000000-0000-4000-8000-000000000005'::uuid,'Create rubric question');
select is(public.submit_assessment_attempt('30000000-0000-4000-8000-000000000006','30000000-0000-4000-8000-000000000005','Combine quantities','assisted'),'30000000-0000-4000-8000-000000000006'::uuid,'Attempt rubric question');
select is(public.evaluate_assessment_attempt('30000000-0000-4000-8000-000000000007','30000000-0000-4000-8000-000000000006',true,'Criteria met'),'30000000-0000-4000-8000-000000000007'::uuid,'Manual rubric evidence');
select throws_ok($$select public.record_competency('30000000-0000-4000-8000-000000000008',(select id from public.roadmap_topics),3::smallint,'30000000-0000-4000-8000-000000000006',null,'Assisted')$$,'22023',null::text,'Assisted response cannot establish L3');
select is(public.record_learning_mistake('30000000-0000-4000-8000-000000000009',(select id from public.roadmap_topics),'30000000-0000-4000-8000-000000000006','Needed hints','Forgot definition','Practice independently',current_date+1),'30000000-0000-4000-8000-000000000009'::uuid,'Corrective journal linked to attempt');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select is((select count(*) from public.assessment_attempts),0::bigint,'Other user sees no attempts');
select throws_ok($$insert into public.portfolio_projects(id,user_id,title,problem,success_criteria) values(gen_random_uuid(),auth.uid(),'Project','Problem','Criteria')$$,'42501',null::text,'Other user cannot insert portfolio evidence');
select * from finish();
rollback;
