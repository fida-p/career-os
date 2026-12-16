-- A single boolean. Never return rows, Auth identities or key material.
with app_tables as (
  select c.oid, c.relrowsecurity, n.nspname
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','careeros_private') and c.relkind in ('r','p')
), rpcs as (
  select p.* from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in (
    'save_study_capacity_plan','import_roadmap','set_roadmap_status','save_study_task',
    'log_study_session','append_study_note','record_review','add_course_content',
    'read_today','export_workspace','restore_workspace')
)
select
  (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
    = array['20261214000100','20261215000100','20261215000200','20261215000300',
            '20261215000350','20261215000400','20261215000500','20261215000600',
            '20261215000700','20261215000750','20261215000800']
  and (select count(*) = 1 from careeros_private.owner_registry r join auth.users u on u.id=r.user_id)
  and (select count(*)=34 and bool_and(relrowsecurity
    and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    and not has_any_column_privilege('anon',oid,'SELECT,INSERT,UPDATE')
    and not has_table_privilege('authenticated',oid,'DELETE,TRUNCATE')
    and (nspname='public' or not has_any_column_privilege('authenticated',oid,'SELECT,INSERT,UPDATE')))
    from app_tables)
  and (select count(*)=11 and count(distinct proname)=11 and count(*) filter(where prosecdef)=9
    and bool_and(has_function_privilege('authenticated',oid,'EXECUTE')
    and not has_function_privilege('anon',oid,'EXECUTE')
    and coalesce(proconfig @> array['search_path=""'],false)) from rpcs)
  and (select count(*)=1 and bool_and(purpose='sign' and not consumed and octet_length(secret)=32)
    from careeros_private.backup_keys) as verified;
