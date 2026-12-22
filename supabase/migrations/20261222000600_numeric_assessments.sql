-- Bounded exact arithmetic on decimal and fraction answers. No dynamic SQL or expression execution.
begin;
alter table public.assessment_questions drop constraint assessment_questions_grading_check;
alter table public.assessment_questions add constraint assessment_questions_grading_check check(grading in ('exact','rubric','numeric'));
create function careeros_private.rational_parts(p text) returns numeric[]
language plpgsql immutable set search_path='' as $$
declare parts text[]; numerator numeric; denominator numeric;
begin
  if p is null or length(p)>100 then return null; end if;
  p:=regexp_replace(btrim(p),'[[:space:]]','','g');
  if p !~ '^[+-]?[0-9]{1,20}([.][0-9]{1,20})?(/[+-]?[0-9]{1,20}([.][0-9]{1,20})?)?$' then return null; end if;
  parts:=string_to_array(p,'/');
  numerator:=parts[1]::numeric;
  denominator:=coalesce(parts[2]::numeric,1);
  if denominator=0 then return null; end if;
  return array[numerator,denominator];
end $$;
create function careeros_private.rational_match(a text,b text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(x[1]*y[2]=y[1]*x[2],false) from
  (select careeros_private.rational_parts(a) as x,careeros_private.rational_parts(b) as y) parts;
$$;
revoke all on function careeros_private.rational_parts(text),careeros_private.rational_match(text,text) from public,anon,authenticated,service_role;
create or replace function public.create_assessment_question(p_id uuid,p_topic uuid,p_prompt text,p_grading text,p_solution text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.assessment_questions%rowtype;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.assessment_questions where id=p_id and user_id=uid;
  if found then
    if (existing.roadmap_topic_id,existing.prompt,existing.grading) is not distinct from (p_topic,btrim(p_prompt),p_grading)
      and exists(select 1 from careeros_private.assessment_solutions where user_id=uid and question_id=p_id and solution=btrim(p_solution)) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  if not exists(select 1 from public.roadmap_topics t join public.roadmap_versions v on v.id=t.version_id and v.user_id=t.user_id
      where t.id=p_topic and t.user_id=uid and v.status='published') then raise exception 'Published topic required' using errcode='22023'; end if;
  if p_grading='numeric' and careeros_private.rational_parts(p_solution) is null then
    raise exception 'Enter a finite decimal or fraction' using errcode='22023';
  end if;
  insert into public.assessment_questions(id,user_id,roadmap_topic_id,prompt,grading) values(p_id,uid,p_topic,btrim(p_prompt),p_grading);
  insert into careeros_private.assessment_solutions(user_id,question_id,solution) values(uid,p_id,btrim(p_solution));
  return p_id;
end $$;

create or replace function public.submit_assessment_attempt(p_id uuid,p_question uuid,p_answer text,p_assistance text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.assessment_attempts%rowtype; grading_mode text; expected text;
begin
  if uid is null or not careeros_private.is_owner() then raise exception 'Owner required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=uid for update;
  select * into existing from public.assessment_attempts where id=p_id and user_id=uid;
  if found then
    if (existing.question_id,existing.answer,existing.assistance) is not distinct from (p_question,btrim(p_answer),p_assistance) then return p_id; end if;
    raise exception 'Request changed' using errcode='40001';
  end if;
  select q.grading,s.solution into grading_mode,expected from public.assessment_questions q
    join careeros_private.assessment_solutions s on s.question_id=q.id and s.user_id=q.user_id
    where q.user_id=uid and q.id=p_question;
  if not found then raise exception 'Question unavailable' using errcode='22023'; end if;
  insert into public.assessment_attempts(id,user_id,question_id,answer,assistance,matched)
    values(p_id,uid,p_question,btrim(p_answer),p_assistance,
      case when grading_mode='exact' then lower(btrim(p_answer))=lower(btrim(expected))
        when grading_mode='numeric' then careeros_private.rational_match(p_answer,expected) else null end);
  return p_id;
end $$;

commit;
