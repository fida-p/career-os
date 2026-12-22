-- Career readiness and auditable portfolio/credential records.
begin;
create table public.application_skill_links (
 id uuid primary key, user_id uuid not null references public.profiles(user_id), application_id uuid not null,
 skill text not null check(length(btrim(skill)) between 1 and 300), importance text not null check(importance in ('required','preferred')),
 roadmap_topic_id uuid, target_level smallint not null check(target_level between 1 and 5),
 rationale text not null check(length(btrim(rationale)) between 1 and 1000), created_at timestamptz not null default now(),
 foreign key(user_id,application_id) references public.job_applications(user_id,id),
 foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id)
);
create table public.project_artifacts (
 id uuid primary key, user_id uuid not null references public.profiles(user_id), project_id uuid not null,
 kind text not null check(kind in ('architecture','implementation','test','deployment','documentation','demo')),
 title text not null check(length(btrim(title)) between 1 and 200), details text not null check(length(btrim(details)) between 1 and 4000),
 outcome text not null check(outcome in ('planned','in progress','verified','failed')),
 evidence_url text check(length(evidence_url)<=2048 and evidence_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
 provenance text not null check(provenance in ('independent','guided','collaborative')),
 roadmap_topic_id uuid, created_at timestamptz not null default now(),
 check(outcome<>'verified' or evidence_url is not null),
 foreign key(user_id,project_id) references public.portfolio_projects(user_id,id),
 foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id)
);
create table public.credentials (
 id uuid primary key, user_id uuid not null references public.profiles(user_id),
 title text not null check(length(btrim(title)) between 1 and 200), issuer text not null check(length(btrim(issuer)) between 1 and 200),
 kind text not null check(kind in ('course certificate','professional certification','badge','degree','other')),
 course_version_id uuid, roadmap_topic_id uuid, created_at timestamptz not null default now(), unique(user_id,id),
 foreign key(user_id,course_version_id) references public.course_versions(user_id,id),
 foreign key(user_id,roadmap_topic_id) references public.roadmap_topics(user_id,id)
);
create table public.credential_events (
 id uuid primary key, user_id uuid not null references public.profiles(user_id), credential_id uuid not null,
 state text not null check(state in ('planned','exam scheduled','exam passed','issued','expired','revoked')),
 event_on date not null, expires_on date check(expires_on>=event_on),
 verification text not null check(verification in ('unverified','owner checked issuer')),
 evidence_url text check(length(evidence_url)<=2048 and evidence_url ~ '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$'),
 notes text not null check(length(btrim(notes)) between 1 and 4000), created_at timestamptz not null default now(),
 check(verification='unverified' or (state in ('issued','expired','revoked') and evidence_url is not null)),
 foreign key(user_id,credential_id) references public.credentials(user_id,id)
);
create table public.growth_cycles (
 id uuid primary key, user_id uuid not null references public.profiles(user_id),
 title text not null check(length(btrim(title)) between 1 and 200), starts_on date not null,
 ends_on date not null check(ends_on>=starts_on and ends_on-starts_on<=365),
 goals text not null check(length(btrim(goals)) between 1 and 4000),
 workplace_context text check(length(workplace_context)<=2000), created_at timestamptz not null default now(), unique(user_id,id)
);
create table public.growth_events (
 id uuid primary key, user_id uuid not null references public.profiles(user_id), cycle_id uuid not null,
 state text not null check(state in ('active','paused','completed','archived')),
 reflection text not null check(length(btrim(reflection)) between 1 and 4000),
 next_steps text not null check(length(btrim(next_steps)) between 1 and 4000), created_at timestamptz not null default now(),
 foreign key(user_id,cycle_id) references public.growth_cycles(user_id,id)
);
-- Explicit owner-only grants. Append corrections rather than deleting evidence.
do $$
declare rel text;
begin
 foreach rel in array array['application_skill_links','project_artifacts','credentials','credential_events','growth_cycles','growth_events'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',rel);
  execute format('grant select on public.%I to authenticated',rel);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',rel);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select careeros_private.is_owner()) and user_id=(select auth.uid()))',rel);
  execute format('create index on public.%I(user_id,created_at,id)',rel);
 end loop;
end $$;
grant insert(id,user_id,application_id,skill,importance,roadmap_topic_id,target_level,rationale) on public.application_skill_links to authenticated;
grant insert(id,user_id,project_id,kind,title,details,outcome,evidence_url,provenance,roadmap_topic_id) on public.project_artifacts to authenticated;
grant insert(id,user_id,title,issuer,kind,course_version_id,roadmap_topic_id) on public.credentials to authenticated;
grant insert(id,user_id,credential_id,state,event_on,expires_on,verification,evidence_url,notes) on public.credential_events to authenticated;
grant insert(id,user_id,title,starts_on,ends_on,goals,workplace_context) on public.growth_cycles to authenticated;
grant insert(id,user_id,cycle_id,state,reflection,next_steps) on public.growth_events to authenticated;
commit;
