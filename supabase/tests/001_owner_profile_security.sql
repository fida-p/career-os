-- LOCAL DISPOSABLE SUPABASE DATABASE ONLY. Never run against hosted/personal data.
-- Run as the local privileged migration/test role with pgTAP available.
-- Synthetic users and data are rolled back. Any assertion failure fails pgTAP.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, pg_catalog;
-- Abort if an owner or application data already exists.
do $$ begin
  if exists (select 1 from careeros_private.owner_registry)
     or exists (select 1 from public.profiles)
     or exists (select 1 from public.goals)
     or exists (select 1 from public.study_capacity_plans)
     or exists (select 1 from public.daily_availability) then
    raise exception 'Refusing to run: use an empty disposable local database';
  end if;
end; $$;
select plan(58);
insert into auth.users (id,email) values
 ('10000000-0000-4000-8000-000000000001','careeros-owner-test@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','careeros-other-test@example.invalid');

-- No authorized owner exists yet.
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select is(careeros_private.is_owner(), false, 'Unprovisioned caller is not owner');
select is((select count(*) from public.profiles), 0::bigint, 'No profile visible before provisioning');
select throws_ok($$insert into public.profiles (display_name) values ('Self appointment')$$, '42501', null::text, 'Unprovisioned caller cannot insert own profile');
select throws_ok($$insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001')$$, '42501', null::text, 'Caller cannot appoint themselves owner');
reset role;

-- Privileged provisioning only.
insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000001');
select throws_ok($$insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000002')$$, '23505', null::text, 'Registry cannot contain two owners');

-- Anonymous role has no table privileges. Clear JWT claims explicitly.
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok('select * from public.profiles', '42501', null::text, 'Anon cannot read profiles');
select throws_ok('select * from public.goals', '42501', null::text, 'Anon cannot read goals');
select throws_ok('select * from public.study_capacity_plans', '42501', null::text, 'Anon cannot read capacity');
select throws_ok('select * from public.daily_availability', '42501', null::text, 'Anon cannot read availability');
select throws_ok($$insert into public.profiles(display_name) values ('Anonymous')$$, '42501', null::text, 'Anon cannot insert');
select throws_ok($$update public.profiles set display_name='Anonymous'$$, '42501', null::text, 'Anon cannot update');
select throws_ok('delete from public.profiles', '42501', null::text, 'Anon cannot delete');
reset role;

-- Authorized owner creates real test rows.
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}';
select is(careeros_private.is_owner(), true, 'Provisioned caller is owner');
select lives_ok($$insert into public.profiles(display_name,timezone) values ('Synthetic owner','Asia/Kolkata')$$, 'Owner creates profile');
select lives_ok($$insert into public.goals(kind,title) values ('learning','Synthetic goal')$$, 'Owner creates goal');
select lives_ok($$insert into public.study_capacity_plans(id,effective_from,weekly_capacity_minutes) values ('20000000-0000-4000-8000-000000000001','2026-01-01',600)$$, 'Owner creates capacity plan');
select lives_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000001',1,120)$$, 'Owner creates daily availability');
select is((select count(*) from public.profiles), 1::bigint, 'Owner sees profile');
select is((select count(*) from public.goals), 1::bigint, 'Owner sees goal');
select is((select count(*) from public.study_capacity_plans), 1::bigint, 'Owner sees capacity');
select is((select count(*) from public.daily_availability), 1::bigint, 'Owner sees availability');
select lives_ok($$update public.profiles set display_name='Updated owner'$$, 'Owner edits profile');
select lives_ok($$update public.goals set status='archived'$$, 'Owner archives goal');
select lives_ok($$update public.study_capacity_plans set weekly_capacity_minutes=540$$, 'Owner edits capacity');
select lives_ok($$update public.daily_availability set available_minutes=100$$, 'Owner edits daily minutes');
select throws_ok($$update public.profiles set timezone='Not/A_Timezone'$$, '23514', null::text, 'Invalid timezone rejected');
select throws_ok($$update public.study_capacity_plans set weekly_capacity_minutes=-1$$, '23514', null::text, 'Negative capacity rejected');
select throws_ok($$update public.study_capacity_plans set weekly_capacity_minutes=10081$$, '23514', null::text, 'Impossible weekly capacity rejected');
select throws_ok($$update public.daily_availability set available_minutes=1441$$, '23514', null::text, 'Impossible daily minutes rejected');
select throws_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000001',8,30)$$, '23514', null::text, 'Invalid weekday rejected');
select throws_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000002',2,30)$$, '23503', null::text, 'Unknown plan rejected');
select throws_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000001',1,30)$$, '23505', null::text, 'Duplicate weekday rejected');
select throws_ok($$update public.profiles set user_id='10000000-0000-4000-8000-000000000002'$$, '42501', null::text, 'Owner cannot transfer profile ownership');
select throws_ok($$update public.goals set user_id='10000000-0000-4000-8000-000000000002'$$, '42501', null::text, 'Owner cannot transfer goal ownership');
select throws_ok($$insert into public.profiles(user_id) values ('10000000-0000-4000-8000-000000000002')$$, '42501', null::text, 'Owner cannot create profile for another user');
select throws_ok('select * from careeros_private.owner_registry', '42501', null::text, 'Owner client cannot read private registry');
select throws_ok($$update careeros_private.owner_registry set user_id='10000000-0000-4000-8000-000000000002'$$, '42501', null::text, 'Owner client cannot transfer registry');
select throws_ok('delete from public.goals', '42501', null::text, 'Deletion intentionally unavailable in Batch A');
reset role;

-- Admin-only synthetic orphan fixture tests composite ownership enforcement.
insert into public.profiles(user_id,display_name) values ('10000000-0000-4000-8000-000000000002','Non-owner fixture');
insert into public.study_capacity_plans(id,user_id,effective_from,weekly_capacity_minutes) values ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','2026-01-01',100);
set local role authenticated;
select throws_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000002',2,30)$$, '23503', null::text, 'Owner cannot link to another user capacity plan');
reset role;

-- A second authenticated account still cannot act as owner.
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}';
select is(careeros_private.is_owner(), false, 'Other authenticated user is not owner');
select is((select count(*) from public.profiles), 0::bigint, 'Non-owner sees no profiles');
select is((select count(*) from public.goals), 0::bigint, 'Non-owner sees no goals');
select is((select count(*) from public.study_capacity_plans), 0::bigint, 'Non-owner sees no capacity');
select is((select count(*) from public.daily_availability), 0::bigint, 'Non-owner sees no availability');
select throws_ok($$insert into public.profiles(display_name) values ('Impostor')$$, '42501', null::text, 'Non-owner cannot create own profile');
select throws_ok($$insert into public.goals(kind,title) values ('career','Impostor')$$, '42501', null::text, 'Non-owner cannot create goal');
select throws_ok($$insert into public.study_capacity_plans(effective_from,weekly_capacity_minutes) values ('2026-01-02',100)$$, '42501', null::text, 'Non-owner cannot create capacity');
select throws_ok($$insert into public.daily_availability(plan_id,weekday,available_minutes) values ('20000000-0000-4000-8000-000000000001',2,100)$$, '42501', null::text, 'Non-owner cannot create availability');
with changed as (update public.profiles set display_name='Impostor' returning 1) select is((select count(*) from changed), 0::bigint, 'Non-owner updates no profile');
with changed as (update public.goals set title='Impostor' returning 1) select is((select count(*) from changed), 0::bigint, 'Non-owner updates no goals');
with changed as (update public.study_capacity_plans set weekly_capacity_minutes=1 returning 1) select is((select count(*) from changed), 0::bigint, 'Non-owner updates no capacity');
with changed as (update public.daily_availability set available_minutes=1 returning 1) select is((select count(*) from changed), 0::bigint, 'Non-owner updates no availability');
select throws_ok('delete from public.profiles', '42501', null::text, 'Non-owner cannot delete profile');
select throws_ok('delete from public.goals', '42501', null::text, 'Non-owner cannot delete goals');
select throws_ok('delete from public.study_capacity_plans', '42501', null::text, 'Non-owner cannot delete capacity');
select throws_ok('delete from public.daily_availability', '42501', null::text, 'Non-owner cannot delete availability');
select throws_ok($$insert into careeros_private.owner_registry(user_id) values ('10000000-0000-4000-8000-000000000002')$$, '42501', null::text, 'Non-owner cannot modify registry');
reset role;
select is((select display_name from public.profiles where user_id='10000000-0000-4000-8000-000000000001'), 'Updated owner'::text, 'Owner record remains unchanged by non-owner');
select * from finish();
rollback;
