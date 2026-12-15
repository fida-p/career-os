# Local database and HTTP checks

Use a non-root account on Linux or WSL. The tested environment used Node 24, PostgreSQL 17.12 (including `initdb`, `pg_ctl`, `psql` and pgcrypto), pgTAP 1.3.3 for that PostgreSQL installation, and PostgREST 16.8. Put the executables on PATH. From the repository root run both commands separately.

```powershell
node tests/concurrency.mjs
node tests/concurrency.mjs --browser
```

Browser mode also requires the frontend dependencies from `npm ci` and Chromium at `/usr/bin/chromium` or the executable specified by `CHROMIUM_PATH`.

Each command creates a temporary private PostgreSQL cluster with broad default API grants and applies the migrations in order. It checks each pgTAP plan and assertion, verifies that the migrations revoke excess privileges and provisions a synthetic owner and second account. PostgreSQL and PostgREST use private Unix sockets. Browser mode additionally opens a temporary loopback bridge. The runner generates ephemeral JWTs and accepts no database connection or account credentials. It cleans up its own temporary cluster on completion.

These are real PostgreSQL, RLS and PostgREST tests. The harness implements a minimal local equivalent of `auth.users`, `auth.uid()` and API roles. Browser mode simulates the Auth endpoints. Keep the Supabase CLI database workflow for platform compatibility. Verify signup restrictions, recovery, token refresh, API schema exposure and hosted project configuration separately before release. Never use a production database for synthetic tests.

## What the HTTP checks establish

- Anonymous, malformed, expired and non-owner credentials cannot import. An owner cannot insert directly into the roadmap table. Invalid inputs leave the library empty.
- Each race starts two HTTP requests under a held profile row lock and verifies both are waiting in PostgreSQL before releasing it. This exercises actual concurrent transactions at READ COMMITTED.
- Identical imports commit once and replay the same version. Conflicting payloads cannot reuse the request ID. Two distinct appends based on the same version produce one commit and one stale rejection. Replaying the winner still succeeds.
- Two concurrent activations using the same expected state produce a single active enrollment and a single event. Competing schedules cannot exceed a shared daily budget. Simultaneous duplicate study and review submissions count actual minutes and advance the queue once.
- A synthetic import exercises 500 topics, 1,000 objectives and 2,000 prerequisite edges and checks stored counts. Timing includes HTTP and publication. It is an environment-specific observation.

## Import performance review

The original import checks owner access, serializes imports with a profile row lock, compares private receipts before the stale-version check, validates mappings and graph edges and publishes in one transaction. Published rows remain immutable. The client must reuse the exact document and request ID after an unconfirmed response. A timeout can occur after a commit. A failed transaction at stricter isolation may require retrying the full request.

On the local PostgreSQL 17.12 setup the upper-bound graph reached 124,750 topic pairs. A newly populated version lacked statistics. The publication guard's recursive nested loop repeatedly scanned its edges. One HTTP client timed out at 20 seconds while PostgreSQL completed the import. A second baseline attempt took 14.04 seconds. With `20261215000350_import_performance.sql`, the same graph took 1.50 seconds on the same test server. Fresh-cluster results vary.

The additive migration discourages nested loops only inside `careeros_private.guard_roadmap_version()`. This can favor a hash or merge join even on small publications. It retains all checks, execution privileges, search path and transaction semantics. To revert the planner preference in a future approved migration use `alter function careeros_private.guard_roadmap_version() reset enable_nestloop;`. No data conversion is required. Recheck query plans and response times on the target PostgreSQL version and hardware. Hosted gateway timeouts, rate limits and network behavior remain unverified.

## Browser and recovery checks

Browser mode uses Playwright Core and an installed Chromium. It builds to a temporary directory with synthetic configuration, serves the production bundle with the headers from `public/_headers`, and intercepts the test API origin. Only Auth endpoints are simulated. Database calls use local PostgREST. It checks owner denial, keyboard access to import, validation, lost response and replay, activation, comparison, capacity, blocked tasks, planner overload, note refresh, time totals, review, course completion, subscriptions, opportunity expiry and signed file validation. Selected screens are checked with axe-core for WCAG 2.0 and 2.1 A/AA rules and viewport overflow at 360px or 1280px. Automated checks cover a subset of WCAG 2.2 and cannot establish conformance.

Both modes prepare a second blank database before writing test data. The destination uses a different owner UUID and independent signing key. PostgREST rejects a changed archive, previews and restores the original, rejects a second application and exports again. Every row is compared after accounting for the expected owner transfer. No keys or archives are printed. The runner checks that a competing table lock rejects restore before consuming the recovery key. Browser mode applies the archive through Settings and verifies the reloaded profile. The expected stale activation and stale session return SQLSTATE 40001. The deliberately blocked restore returns 55P03. PostgREST may log HTTP 500 for these explicitly tested conflicts.
