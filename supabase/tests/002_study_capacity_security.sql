-- LOCAL DISPOSABLE SUPABASE DATABASE ONLY. All fixtures roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, pg_catalog;
do $$ begin
  if exists (select 1 from careeros_private.owner_registry)
    or exists (select 1 from public.profiles)
    or exists (select 1 from public.study_capacity_plans)
    or exists (select 1 from public.daily_availability) then
    raise exception 'Refusing to test against nonempty application data';
  end if;
end $$;
select plan(27);
insert into auth.users(id,email) values
  ('30000000-0000-4000-8000-000000000001','capacity-owner@example.invalid'),
  ('30000000-0000-4000-8000-000000000002','capacity-other@example.invalid');

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}';
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,60])$$,'42501',null::text,'Unprovisioned caller denied');
reset role;
insert into careeros_private.owner_registry(user_id) values ('30000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id) values ('30000000-0000-4000-8000-000000000001');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,60])$$,'42501',null::text,'Anonymous caller denied');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000002"}';
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,60])$$,'42501',null::text,'Other authenticated caller denied');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}';
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,60])$$,'22023',null::text,'Timezone required');
update public.profiles set timezone='UTC';
select throws_ok($$select public.save_study_capacity_plan(current_date-1,600,array[60,60,60,60,60,60,60])$$,'22023',null::text,'Past date rejected');
select throws_ok($$select public.save_study_capacity_plan(null,600,array[60,60,60,60,60,60,60])$$,'22023',null::text,'Missing date rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,-1,array[60,60,60,60,60,60,60])$$,'22023',null::text,'Negative weekly cap rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,10081,array[60,60,60,60,60,60,60])$$,'22023',null::text,'Excessive weekly cap rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60])$$,'22023',null::text,'Six daily values rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,null])$$,'22023',null::text,'Null daily value rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,1441])$$,'22023',null::text,'Excessive daily value rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,60,60,60,60,60,-1])$$,'22023',null::text,'Negative daily value rejected');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,600,array[[60,60,60,60,60,60,60]])$$,'22023',null::text,'Multidimensional array rejected');
select is((select count(*) from public.study_capacity_plans),0::bigint,'Invalid calls create no plans');
select lives_ok($$select public.save_study_capacity_plan(current_date+1,600,array[60,90,120,0,30,90,60])$$,'Owner saves first plan');
select is((select count(*) from public.daily_availability),7::bigint,'Exactly seven daily rows saved');
select is((select array_agg(available_minutes order by weekday) from public.daily_availability),array[60,90,120,0,30,90,60],'Monday through Sunday stored in order');
select throws_ok($$select public.save_study_capacity_plan(current_date+1,1,array[0,0,0,0,0,0,0])$$,'23505',null::text,'Duplicate date cannot silently overwrite');
select is((select weekly_capacity_minutes from public.study_capacity_plans),600,'Original cap retained after duplicate');
select lives_ok($$select public.save_study_capacity_plan(current_date+1,540,array[60,60,60,60,60,60,60],true)$$,'Explicit same-date correction succeeds');
select is((select count(*) from public.study_capacity_plans),1::bigint,'Correction retains original plan identity');
select is((select sum(available_minutes) from public.daily_availability),420::bigint,'Correction saves all seven daily values');
select throws_ok($$select public.save_study_capacity_plan(current_date+2,0,array[0,0,0,0,0,0,0],true)$$,'22023',null::text,'Correction cannot create a new plan');
select lives_ok($$select public.save_study_capacity_plan(current_date+2,0,array[0,0,0,0,0,0,0])$$,'New effective date allows zero availability');
select is((select count(*) from public.study_capacity_plans),2::bigint,'Earlier effective-dated plan retained');
reset role;

-- Force a failure during daily INSERT, after the parent plan is inserted.
create function public.capacity_test_force_failure() returns trigger language plpgsql as $$
begin
  if new.weekday=4 and new.available_minutes=777 then
    raise exception 'Synthetic daily write failure' using errcode='P0001';
  end if;
  return new;
end $$;
create trigger capacity_test_force_failure before insert on public.daily_availability
for each row execute function public.capacity_test_force_failure();
set local role authenticated;
select throws_ok($$select public.save_study_capacity_plan(current_date+3,600,array[60,60,60,777,60,60,60])$$,'P0001',null::text,'Forced daily write failure aborts RPC');
select is((select count(*) from public.study_capacity_plans where effective_from=current_date+3),0::bigint,'Parent insert rolled back after daily failure');
reset role;
select * from finish();
rollback;
