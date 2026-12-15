-- Enrollment changes never rewrite published snapshots or learning records.
begin;
create table public.roadmap_status_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  version_id uuid not null,
  previous_status text check (previous_status in ('active','paused','completed','archived')),
  status text not null check (status in ('active','paused','completed','archived')),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id,version_id) references public.roadmap_enrollments(user_id,version_id)
);
create index roadmap_status_history on public.roadmap_status_events(user_id,version_id,created_at);
alter table public.roadmap_status_events enable row level security;
revoke all on public.roadmap_status_events from public,anon,authenticated,service_role;
grant select on public.roadmap_status_events to authenticated;
create policy owner_read on public.roadmap_status_events for select to authenticated
  using ((select careeros_private.is_owner()) and user_id=(select auth.uid()));

create function public.set_roadmap_status(p_version uuid,p_status text,p_expected text,p_active uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  library uuid;
  current_active uuid;
  prior text;
  enrollment uuid;
begin
  if uid is null or not careeros_private.is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  perform 1 from public.profiles where user_id=uid for update;
  if not found then raise exception 'Owner profile required' using errcode='42501'; end if;
  select roadmap_id into library from public.roadmap_versions
    where user_id=uid and id=p_version and status='published';
  if not found then raise exception 'Published version required' using errcode='22023'; end if;
  select version_id into current_active from public.roadmap_enrollments
    where user_id=uid and status='active';
  select status into prior from public.roadmap_enrollments
    where user_id=uid and version_id=p_version;
  -- Never pause a different primary than the one in the confirmed preview.
  if prior is distinct from p_expected or current_active is distinct from p_active then
    raise exception 'Enrollment changed. Refresh before confirming.' using errcode='40001';
  end if;
  if p_status is null or not (case coalesce(prior,'new')
    when 'new' then p_status in ('active','archived')
    when 'active' then p_status in ('paused','completed','archived')
    when 'paused' then p_status in ('active','completed','archived')
    when 'completed' then p_status='archived'
    when 'archived' then p_status='paused'
    else false end)
  then raise exception 'Invalid enrollment transition' using errcode='22023'; end if;

  if p_status='active' and current_active is not null then
    update public.roadmap_enrollments set status='paused' where user_id=uid and version_id=current_active;
    insert into public.roadmap_status_events(user_id,version_id,previous_status,status)
      values(uid,current_active,'active','paused');
  end if;
  insert into public.roadmap_enrollments(user_id,roadmap_id,version_id,status)
    values(uid,library,p_version,p_status)
    on conflict (user_id,version_id) do update set status=excluded.status
    returning id into enrollment;
  insert into public.roadmap_status_events(user_id,version_id,previous_status,status)
    values(uid,p_version,prior,p_status);
  return enrollment;
end $$;
revoke all on function public.set_roadmap_status(uuid,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.set_roadmap_status(uuid,text,text,uuid) to authenticated;
commit;
