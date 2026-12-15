-- Task 010B: atomic capacity plan save using existing owner RLS.
-- No existing plan or data is changed by this migration.
begin;

create function public.save_study_capacity_plan(
  p_effective_from date,
  p_weekly_capacity_minutes integer,
  p_daily_minutes integer[],
  p_correct_existing boolean default false
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_zone text;
  v_plan uuid;
begin
  if v_user is null or not careeros_private.is_owner() then
    raise exception 'Owner access required' using errcode = '42501';
  end if;

  select timezone into v_zone from public.profiles where user_id = v_user;
  if v_zone is null then
    raise exception 'Set your profile timezone first' using errcode = '22023';
  end if;
  -- New plans and explicit corrections must not rewrite past dates.
  if p_effective_from is null or not pg_catalog.isfinite(p_effective_from)
      or p_effective_from < (pg_catalog.now() at time zone v_zone)::date then
    raise exception 'Choose today or a future effective date' using errcode = '22023';
  end if;
  if p_weekly_capacity_minutes is null or p_weekly_capacity_minutes not between 0 and 10080 then
    raise exception 'Weekly capacity must be 0 to 10080 minutes' using errcode = '22023';
  end if;
  if p_daily_minutes is null or pg_catalog.array_ndims(p_daily_minutes) is distinct from 1
      or pg_catalog.array_lower(p_daily_minutes, 1) is distinct from 1
      or pg_catalog.cardinality(p_daily_minutes) <> 7
      or exists (select 1 from pg_catalog.unnest(p_daily_minutes) as d(minutes)
                 where d.minutes is null or d.minutes not between 0 and 1440) then
    raise exception 'Supply seven daily budgets, Monday to Sunday, each 0 to 1440 minutes' using errcode = '22023';
  end if;
  if p_correct_existing is null then
    raise exception 'Correction flag must be true or false' using errcode = '22023';
  end if;

  if p_correct_existing then
    -- Explicit correction only; no implicit overwriting on duplicate dates.
    update public.study_capacity_plans
    set weekly_capacity_minutes = p_weekly_capacity_minutes
    where user_id = v_user and effective_from = p_effective_from
    returning id into v_plan;
    if v_plan is null then
      raise exception 'No plan exists for that effective date' using errcode = '22023';
    end if;
  else
    insert into public.study_capacity_plans(user_id, effective_from, weekly_capacity_minutes)
    values (v_user, p_effective_from, p_weekly_capacity_minutes)
    returning id into v_plan;
  end if;

  insert into public.daily_availability(user_id, plan_id, weekday, available_minutes)
  select v_user, v_plan, d.position::smallint, d.minutes
  from pg_catalog.unnest(p_daily_minutes) with ordinality as d(minutes, position)
  on conflict (user_id, plan_id, weekday)
  do update set available_minutes = excluded.available_minutes;

  return v_plan;
end;
$$;

revoke all on function public.save_study_capacity_plan(date, integer, integer[], boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.save_study_capacity_plan(date, integer, integer[], boolean)
  to authenticated;

-- Explicitly preserve the existing owner-only table grants and RLS policies.
-- The application must use this RPC for all capacity writes, not sequential API calls.
-- A privileged owner client can still use the original direct table grants.
-- Weekly cap and sum of daily budgets remain independent constraints.
commit;
