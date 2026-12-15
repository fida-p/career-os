-- Only for an empty, disposable database. No external services.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public,extensions,pg_catalog;
do $$ begin
  if exists(select 1 from careeros_private.owner_registry) or exists(select 1 from public.profiles)
  then raise exception 'Requires empty test database'; end if;
end $$;
select plan(17);
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','other@example.invalid');
insert into careeros_private.owner_registry(user_id) values('10000000-0000-4000-8000-000000000001');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
insert into public.profiles default values;
set local role authenticated;
select import_roadmap(jsonb_build_object('schema_version',1,'request_id',gen_random_uuid(),
 'roadmap',jsonb_build_object('title','Plan '||n),
 'stages','[{"title":"Stage","phases":[{"title":"Phase","modules":[{"title":"Module","topics":[{"title":"Topic","key":"t","prerequisites":[],"objectives":[{"key":"o","title":"Objective","description":"Describe"}]}]}]}]}]'::jsonb))
from generate_series(1,2) n;
create function pg_temp.version_id(n int) returns uuid language sql as
$$select id from public.roadmap_versions where title='Plan '||n$$;
set local role anon;
select throws_ok($$select set_roadmap_status(null,'active',null,null)$$,'42501',null::text,'Anon denied');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select throws_ok($$select set_roadmap_status(null,'active',null,null)$$,'42501',null::text,'Non-owner denied');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
select throws_ok($$select set_roadmap_status(gen_random_uuid(),'active',null,null)$$,'22023',null::text,'Unknown version rejected');
select throws_ok($$select set_roadmap_status(pg_temp.version_id(1),'completed',null,null)$$,'22023',null::text,'Cannot complete unopened version');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(1),'active',null,null)$$,'Explicit activation');
select throws_ok($$select set_roadmap_status(pg_temp.version_id(2),'active',null,null)$$,'40001',null::text,'Stale switch rejected');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(2),'active',null,pg_temp.version_id(1))$$,'Switch primary');
select is((select status from roadmap_enrollments where version_id=pg_temp.version_id(1)),'paused','Prior paused');
select is((select count(*) from roadmap_enrollments where status='active'),1::bigint,'One active');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(2),'paused','active',pg_temp.version_id(2))$$,'Pause');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(2),'completed','paused',null)$$,'Complete');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(2),'archived','completed',null)$$,'Archive');
select lives_ok($$select set_roadmap_status(pg_temp.version_id(2),'paused','archived',null)$$,'Restore paused');
select is((select count(*) from roadmap_status_events),7::bigint,'All transitions recorded');
select throws_ok($$delete from roadmap_status_events$$,'42501',null::text,'No direct history changes');
select is((select count(*) from roadmap_versions where status='published'),2::bigint,'Both snapshots retained');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select is((select count(*) from roadmap_status_events),0::bigint,'Other user sees no history');
select * from finish();
rollback;
