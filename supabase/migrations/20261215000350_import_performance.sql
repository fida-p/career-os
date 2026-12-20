-- The new version has no statistics when the publication guard runs.
-- A nested loop can rescan all 2,000 edges for each reachable topic pair.
-- Discourage that plan only inside this trigger, retaining the original
-- publication checks, owner, search path, execution privileges and RLS.
begin;
alter function careeros_private.guard_roadmap_version() set enable_nestloop = off;
commit;
