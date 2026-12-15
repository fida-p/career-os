-- Task 011A: owner-only roadmap foundation. No personal seed data.
-- Client writes are intentionally closed until the atomic import/lifecycle RPCs exist.
begin;

create table public.roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create table public.roadmap_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  roadmap_id uuid not null,
  version_number integer not null check (version_number > 0),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'published') = (published_at is not null)),
  foreign key (user_id, roadmap_id) references public.roadmaps(user_id,id) on delete restrict,
  unique (user_id, roadmap_id, version_number),
  unique (user_id, id),
  unique (user_id, roadmap_id, id)
);

-- Catalog identities are independent of the version-specific snapshot content.
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id,id)
);
create table public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  topic_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  foreign key (user_id,topic_id) references public.topics(user_id,id) on delete restrict,
  unique (user_id,topic_id,id)
);

create table public.roadmap_stages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  position integer not null check (position > 0),
  foreign key (user_id,version_id) references public.roadmap_versions(user_id,id) on delete restrict,
  unique (user_id,version_id,id),
  unique (user_id,version_id,position)
);

create table public.roadmap_phases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  stage_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  position integer not null check (position > 0),
  foreign key (user_id,version_id) references public.roadmap_versions(user_id,id) on delete restrict,
  foreign key (user_id,version_id,stage_id) references public.roadmap_stages(user_id,version_id,id) on delete restrict,
  unique (user_id,version_id,id),
  unique (user_id,version_id,stage_id,position)
);

create table public.roadmap_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  phase_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  position integer not null check (position > 0),
  foreign key (user_id,version_id) references public.roadmap_versions(user_id,id) on delete restrict,
  foreign key (user_id,version_id,phase_id) references public.roadmap_phases(user_id,version_id,id) on delete restrict,
  unique (user_id,version_id,id),
  unique (user_id,version_id,phase_id,position)
);

create table public.roadmap_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  module_id uuid not null,
  topic_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  position integer not null check (position > 0),
  difficulty text check (difficulty in ('beginner','intermediate','advanced')),
  estimated_minutes integer check (estimated_minutes > 0),
  priority integer check (priority between 1 and 5),
  target_level smallint check (target_level between 0 and 5),
  foreign key (user_id,version_id,module_id) references public.roadmap_modules(user_id,version_id,id) on delete restrict,
  foreign key (user_id,topic_id) references public.topics(user_id,id) on delete restrict,
  unique (user_id,version_id,id),
  unique (user_id,version_id,id,topic_id),
  unique (user_id,version_id,topic_id),
  unique (user_id,version_id,module_id,position)
);
create table public.roadmap_objectives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  roadmap_topic_id uuid not null,
  topic_id uuid not null,
  objective_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null check (char_length(btrim(description)) > 0),
  rubric text,
  position integer not null check (position > 0),
  target_level smallint check (target_level between 0 and 5),
  foreign key (user_id,version_id,roadmap_topic_id,topic_id) references public.roadmap_topics(user_id,version_id,id,topic_id) on delete restrict,
  foreign key (user_id,topic_id,objective_id) references public.learning_objectives(user_id,topic_id,id) on delete restrict,
  unique (user_id,version_id,objective_id),
  unique (user_id,version_id,roadmap_topic_id,position)
);
create table public.topic_prerequisites (
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  version_id uuid not null,
  roadmap_topic_id uuid not null,
  prerequisite_topic_id uuid not null,
  check (roadmap_topic_id <> prerequisite_topic_id),
  primary key (user_id,version_id,roadmap_topic_id,prerequisite_topic_id),
  foreign key (user_id,version_id,roadmap_topic_id) references public.roadmap_topics(user_id,version_id,id) on delete restrict,
  foreign key (user_id,version_id,prerequisite_topic_id) references public.roadmap_topics(user_id,version_id,id) on delete restrict
);
create index topic_prerequisites_reverse_idx on public.topic_prerequisites(user_id,version_id,prerequisite_topic_id);

-- One enrollment per version; a single primary active roadmap is the proposed MVP rule.
create table public.roadmap_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete restrict default auth.uid(),
  roadmap_id uuid not null,
  version_id uuid not null,
  status text not null default 'paused' check (status in ('active','paused','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id,roadmap_id,version_id) references public.roadmap_versions(user_id,roadmap_id,id) on delete restrict,
  unique (user_id,version_id)
);
create unique index roadmap_one_active_idx on public.roadmap_enrollments(user_id) where status='active';
create trigger roadmap_touch before update on public.roadmaps for each row execute function careeros_private.touch_updated_at();
create trigger roadmap_enrollment_touch before update on public.roadmap_enrollments for each row execute function careeros_private.touch_updated_at();

-- A draft can be assembled by a future controlled import RPC. Publishing freezes
-- version metadata and all snapshot rows. Lock the version row when modifying
-- content so publication and editing cannot race under ordinary READ COMMITTED.
create function careeros_private.guard_roadmap_content() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare v_user uuid; v_version uuid; v_status text;
begin
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.version_id is distinct from old.version_id then
      raise exception 'Cannot move curriculum rows between versions' using errcode='55000';
    end if;
  end if;
  if tg_op = 'DELETE' then v_user := old.user_id; v_version := old.version_id;
  else v_user := new.user_id; v_version := new.version_id; end if;
  select status into v_status from public.roadmap_versions where user_id=v_user and id=v_version for update;
  if v_status is distinct from 'draft' then
    raise exception 'Curriculum version must exist and be draft' using errcode='55000';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;

create function careeros_private.guard_roadmap_version() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op='INSERT' then
    if new.status is distinct from 'draft' or new.published_at is not null then
      raise exception 'Create a draft before publishing' using errcode='55000';
    end if;
    return new;
  end if;
  if old.status='published' then
    raise exception 'Published versions are immutable' using errcode='55000';
  end if;
  if tg_op='DELETE' then return old; end if;
  if (new.id,new.user_id,new.roadmap_id,new.version_number) is distinct from (old.id,old.user_id,old.roadmap_id,old.version_number) then
    raise exception 'Version identity cannot change' using errcode='55000';
  end if;
  if new.status='published' then
    if not exists (select 1 from public.roadmap_topics t where t.user_id=new.user_id and t.version_id=new.id)
      or exists (select 1 from public.roadmap_topics t where t.user_id=new.user_id and t.version_id=new.id
        and not exists (select 1 from public.roadmap_objectives o where o.user_id=t.user_id and o.version_id=t.version_id and o.roadmap_topic_id=t.id)) then
      raise exception 'Publication requires topics with objectives' using errcode='23514';
    end if;
    if exists (
      with recursive reach(source_id,target_id) as (
        select roadmap_topic_id,prerequisite_topic_id from public.topic_prerequisites where user_id=new.user_id and version_id=new.id
        union
        select r.source_id,p.prerequisite_topic_id from reach r join public.topic_prerequisites p on p.roadmap_topic_id=r.target_id
          where p.user_id=new.user_id and p.version_id=new.id
      ) select 1 from reach where source_id=target_id
    ) then raise exception 'Prerequisite cycle' using errcode='23514'; end if;
    new.published_at := pg_catalog.now();
  end if;
  return new;
end; $$;
create trigger guard_roadmap_version before insert or update or delete on public.roadmap_versions
for each row execute function careeros_private.guard_roadmap_version();

create function careeros_private.guard_roadmap_enrollment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if (new.id,new.user_id,new.roadmap_id,new.version_id) is distinct from (old.id,old.user_id,old.roadmap_id,old.version_id) then
      raise exception 'Enrollment identity cannot change' using errcode='55000';
    end if;
  end if;
  if not exists (select 1 from public.roadmap_versions v where v.user_id=new.user_id and v.roadmap_id=new.roadmap_id and v.id=new.version_id and v.status='published') then
    raise exception 'Enrollment requires a published version' using errcode='23514';
  end if;
  return new;
end; $$;
create trigger guard_roadmap_enrollment before insert or update on public.roadmap_enrollments
for each row execute function careeros_private.guard_roadmap_enrollment();

revoke all on function careeros_private.guard_roadmap_content(), careeros_private.guard_roadmap_version(), careeros_private.guard_roadmap_enrollment() from public, anon, authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['roadmap_stages','roadmap_phases','roadmap_modules','roadmap_topics','roadmap_objectives','topic_prerequisites'] loop
    execute format('create trigger guard_roadmap_content before insert or update or delete on public.%I for each row execute function careeros_private.guard_roadmap_content()',t);
  end loop;
  foreach t in array array['roadmaps','roadmap_versions','roadmap_stages','roadmap_phases','roadmap_modules','topics','roadmap_topics','learning_objectives','roadmap_objectives','topic_prerequisites','roadmap_enrollments'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role',t);
    execute format('grant select on table public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',t);
  end loop;
end; $$;
-- No direct client mutations or import RPC yet. Future RPCs must explicitly
-- verify owner identity and perform the complete import in one transaction.
commit;
