-- Atomic, explicitly approved recovery using existing validation and history.
begin;
create function public.apply_schedule_recovery(p_moves jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  item jsonb;
  task public.study_tasks%rowtype;
  count_saved integer:=0;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  if not found then raise exception 'Owner profile required' using errcode='42501'; end if;
  if p_moves is null or jsonb_typeof(p_moves)<>'array' or jsonb_array_length(p_moves) not between 1 and 100 then
    raise exception 'Invalid recovery batch' using errcode='22023';
  end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_moves) x)<>jsonb_array_length(p_moves) then
    raise exception 'Duplicate or missing task ID' using errcode='22023';
  end if;
  for item in select value from jsonb_array_elements(p_moves) loop
    select * into task from public.study_tasks where user_id=uid and id=(item->>'id')::uuid;
    if not found or task.status not in ('scheduled','deferred') or task.revision is distinct from (item->>'revision')::integer then
      raise exception 'Task changed' using errcode='40001';
    end if;
    perform public.save_study_task(task.id,task.revision,task.title,task.kind,(item->>'date')::date,task.estimated_minutes,
      'scheduled',task.deadline,task.roadmap_topic_id,task.goal_id,task.project,task.activity_id,task.override_reason);
    count_saved:=count_saved+1;
  end loop;
  return count_saved;
end $$;
revoke all on function public.apply_schedule_recovery(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.apply_schedule_recovery(jsonb) to authenticated;
commit;
