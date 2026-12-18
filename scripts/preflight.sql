-- One read-only result. Do not select profile data, Auth identities or keys.
with expected(name) as (
  values ('public.profiles'), ('public.goals'), ('public.study_capacity_plans'),
    ('public.daily_availability'), ('public.roadmaps'), ('public.roadmap_versions'),
    ('public.roadmap_stages'), ('public.roadmap_phases'), ('public.roadmap_modules'),
    ('public.topics'), ('public.learning_objectives'), ('public.roadmap_topics'),
    ('public.roadmap_objectives'), ('public.topic_prerequisites'), ('public.roadmap_enrollments'),
    ('careeros_private.owner_registry'), ('careeros_private.roadmap_import_receipts')
), checks as (
  select
    current_setting('server_version_num')::integer >= 150000 as postgres_ok,
    (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
      = array['20261214000100','20261215000100','20261215000200','20261215000300'] as history_ok,
    (select count(*) = 1 from careeros_private.owner_registry r
      join auth.users u on u.id = r.user_id) as owner_ok,
    (select count(*) = 17 from expected e join pg_catalog.pg_class c on c.oid = to_regclass(e.name)
      where c.relkind = 'r' and c.relrowsecurity
        and pg_has_role(current_user, c.relowner, 'USAGE')
        and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
        and not has_table_privilege('authenticated',c.oid,'DELETE,TRUNCATE')
        and not has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE')
        and (e.name not like 'public.%' or (
          has_table_privilege('authenticated',c.oid,'SELECT')
          and exists (select from pg_policy where polrelid = c.oid and polname = 'owner_read'
            and polcmd = 'r' and pg_get_expr(polqual,polrelid) like '%is_owner()%')
        ))
        and (e.name not like 'careeros_private.%' or
          not has_any_column_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE'))) as tables_ok,
    to_regnamespace('extensions') is not null and exists (
      select from pg_available_extensions where name = 'pgcrypto'
    ) and not exists (
      select from pg_extension where extname = 'pgcrypto' and extnamespace <> to_regnamespace('extensions')
    ) as crypto_ok,
    to_regprocedure('public.import_roadmap(jsonb)') is not null and
    to_regprocedure('public.save_study_capacity_plan(date,integer,integer[],boolean)') is not null and
    not exists (
      select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'careeros_private') and
        p.proname in ('import_roadmap','save_study_capacity_plan','is_owner') and
        (has_function_privilege('anon',p.oid,'EXECUTE') or
         not has_function_privilege('authenticated',p.oid,'EXECUTE') or
         (p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'],false)))
    ) and
    exists (select from pg_proc p where p.oid = to_regprocedure('careeros_private.guard_roadmap_version()')
      and pg_has_role(current_user,p.proowner,'USAGE')) as baseline_ok,
    to_regclass('public.roadmap_status_events') is null and to_regclass('public.study_tasks') is null
      and to_regclass('public.study_sessions') is null and to_regclass('public.courses') is null
      and to_regprocedure('public.read_today()') is null
      and to_regclass('careeros_private.backup_keys') is null as no_partial_upgrade
)
select case
  when postgres_ok is not true then 'check_postgres'
  when history_ok is not true then 'check_history'
  when owner_ok is not true then 'check_owner'
  when tables_ok is not true then 'check_tables_and_grants'
  when crypto_ok is not true then 'check_pgcrypto'
  when baseline_ok is not true then 'check_baseline_functions'
  when no_partial_upgrade is not true then 'check_schema_drift'
  else 'careeros_baseline_ok'
end as result from checks;
