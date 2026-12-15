-- CareerOS Batch A: owner authorization, profile, goals, capacity.
-- Fresh database only. Review and test before applying to a hosted project.
-- No actual owner, profile, or personal data is seeded here.
begin;

create schema careeros_private;
revoke all on schema careeros_private from public, anon, authenticated, service_role;
grant usage on schema careeros_private to authenticated;

create table careeros_private.owner_registry (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  provisioned_at timestamptz not null default now()
);
alter table careeros_private.owner_registry enable row level security;
-- Intentionally no client policies and no client table privileges.
revoke all on table careeros_private.owner_registry from public, anon, authenticated, service_role;

create function careeros_private.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from careeros_private.owner_registry r
    where r.user_id = (select auth.uid())
  );
$$;
revoke all on function careeros_private.is_owner() from public, anon, authenticated, service_role;
grant execute on function careeros_private.is_owner() to authenticated;

create function careeros_private.valid_timezone(value text) returns boolean
language sql stable security invoker set search_path = ''
as $$ select exists (select 1 from pg_catalog.pg_timezone_names t where t.name = value); $$;
revoke all on function careeros_private.valid_timezone(text) from public, anon, authenticated, service_role;
grant execute on function careeros_private.valid_timezone(text) to authenticated;

create function careeros_private.touch_updated_at() returns trigger
language plpgsql security invoker set search_path = ''
as $$ begin new.updated_at := pg_catalog.now(); return new; end; $$;
revoke all on function careeros_private.touch_updated_at() from public, anon, authenticated, service_role;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete restrict default auth.uid(),
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 120),
  timezone text check (timezone is null or careeros_private.valid_timezone(timezone)),
  career_stage text check (career_stage is null or char_length(btrim(career_stage)) between 1 and 120),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  kind text not null check (kind in ('learning', 'career')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  target_date date,
  status text not null default 'active' check (status in ('active','paused','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_owner_status_idx on public.goals(user_id, status);

-- One effective-dated weekly capacity plan, with daily availability budgets.
-- Weekly limit and daily availability are independent constraints, not duplicates.
-- No plan means unconfigured; a zero-minute plan means deliberately unavailable.
create table public.study_capacity_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  effective_from date not null,
  weekly_capacity_minutes integer not null check (weekly_capacity_minutes between 0 and 10080),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, effective_from),
  unique (user_id, id)
);

create table public.daily_availability (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  plan_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7), -- ISO Monday=1
  available_minutes integer not null check (available_minutes between 0 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, plan_id) references public.study_capacity_plans(user_id, id) on delete restrict,
  unique (user_id, plan_id, weekday)
);

-- Explicit grants. Do not rely on Supabase's project-specific default grants.
-- Client updates cannot change primary keys, owner IDs or creation timestamps.
-- Clients have no profile/plan deletion privileges; history is retained.
do $$
declare t text;
begin
  foreach t in array array['profiles','goals','study_capacity_plans','daily_availability'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id = (select auth.uid()))', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select careeros_private.is_owner()) and user_id = (select auth.uid()))', t);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select careeros_private.is_owner()) and user_id = (select auth.uid())) with check ((select careeros_private.is_owner()) and user_id = (select auth.uid()))', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function careeros_private.touch_updated_at()', t);
  end loop;
end;
$$;

grant insert (user_id, display_name, timezone, career_stage, preferences),
      update (display_name, timezone, career_stage, preferences)
      on public.profiles to authenticated;
grant insert (id, user_id, kind, title, description, target_date, status),
      update (kind, title, description, target_date, status)
      on public.goals to authenticated;
grant insert (id, user_id, effective_from, weekly_capacity_minutes),
      update (weekly_capacity_minutes)
      on public.study_capacity_plans to authenticated;
grant insert (id, user_id, plan_id, weekday, available_minutes),
      update (available_minutes)
      on public.daily_availability to authenticated;
-- Deliberately no DELETE grant/policy in Batch A. Goals can be archived;
-- explicit confirmed deletion and account retirement are separate tasks.
commit;
