# CareerOS v0.1 release checklist

Branch review candidate. No hosting, account change or migration to a personal database is part of this build. The existing four migrations remain unchanged. Obtain owner approval before any production operation.

For the existing installation at migration `20261215000300`, use the [Windows PowerShell procedure](windows-deployment.md). Keep the current frontend until all seven migrations and backup arrangements are verified.

## Reproduce locally

Use Node 24 and the committed lockfile. No service, billing changes or application credentials are required for the automated checks.

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

For database and browser tests, use [the isolated Linux or WSL runner](local-db-tests.md). It creates its own databases and never connects to the app's configured project. Check both GitHub Actions workflows on the exact release commit. The separate frontend workflow builds without secrets and does not deploy.

For interactive development, use a dedicated non-production HTTPS Supabase project with the full schema and a synthetic owner. Create an ignored `.env.local` file using the blank template below. Configure the URL and publishable key, then restart `npm run dev`. With both values absent the workspace stays locked. Incomplete configuration, credential-bearing URLs and keys outside the publishable format stop the build. Browser-visible variables must never contain a database password, recovery key or service-role credential.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

## Database review order

Verify the migration history, PostgreSQL version and extension schema on an authorized **disposable** environment. The candidate assumes PostgreSQL 15+ and pgcrypto in `extensions`. Review privileged functions, grants, RLS policies and schema exposure. The trusted migration role must own the application tables so the recovery transaction can manage specific triggers. Do not expose `careeros_private` in the API.

| Suffix after 20261215 | Change | Verification |
|---|---|---|
| 000350 | Limit the planner setting to the publication guard | 003, 004 and HTTP graph test |
| 000400 | Locked roadmap transitions and event history | 005 and concurrent activation |
| 000500 | Capacity-checked tasks, links and revisions | 006 and concurrent scheduling |
| 000600 | Study logs, notes, evidence, reviews and attempts | 007 and duplicate submissions |
| 000700 | Providers, versioned course activities, mappings, subscriptions and opportunities | 008 and course workflow |
| 000750 | Owner-scoped Today snapshot | 008 and browser |
| 000800 | Signed export and authenticated, empty-target recovery | 009 and two-database HTTP round trip |

For a new installation, apply the complete migration directory in ascending order. For an installation already at `20261215000300`, only the seven newer files are pending. Review a migration dry run against the intended disposable project. Stop on drift. Keep synthetic tests away from personal databases. Before any approved production rollout, secure a verified independent pre-change backup through an authorized database administrator. The new in-app exporter is unavailable before the recovery migration. Read [recovery](recovery.md) before entering personal records.

## Owner access

- Disable public signup, anonymous sign-in and unused identity providers. Provision the single owner manually following [database foundation](database-foundation.md). Existing owners do not need reprovisioning. A blank profile is created on first successful sign-in. Verify a second authenticated account has no access.
- Restrict Auth site and redirect URLs to the exact approved origins. Keep one secure route to administrative account recovery. For a lost password, the authorized project administrator should verify ownership and use Supabase Auth administration to update the **existing** user's credentials securely and revoke prior sessions. Preserve the user UUID. Do not delete and recreate the owner or enable public signup. Test recovery and session expiry on an isolated account. The app has no public password-reset endpoint.
- The browser retains the Supabase session and theme. Sign out on shared devices. Never log headers, user records, request bodies or backup contents. Protect the administrator account and private key escrow separately.

## Static frontend

Use the repository root, Node 24, `npm ci` then `npm run build:pages` with the two public settings in the process environment, and publish only `dist/` to an approved HTTPS static host. Hash navigation needs no route rewrite. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the intended environment **at build time**. Confirm the URL and key refer to the same project. Preview builds must never use production credentials. The Pages command restricts `dist/_headers` to the exact project host and checks the static output. The regular `npm run build` permits an unconfigured, locked workspace for CI. Use only the verified Pages build for release. For a custom API domain or another static host configure equivalent headers explicitly. Verify response headers in the browser, including CSP, framing restrictions and no-referrer. Verify current free-tier limits and block paid upgrades before enabling services.

## Acceptance and rollback

1. In isolation verify login, logout, unauthorized and expired sessions, a second browser, planner dates near midnight, lost network responses, and persisted changes after reload. Use the smoke path in the README. Verify actual data on mobile and desktop. Manually check keyboard focus, contrast and screen-reader output. Measure cold Today load and writes under a representative connection.
2. Verify signed backups, key escrow and restore on another empty installation. Check gateway body limits and timeouts. Never rely exclusively on managed backups.
3. After separate approvals, release compatible database changes before switching the frontend. Keep the prior frontend artifact. If checks fail, stop rollout and revert to the prior static build. Preserve database tables, event history, receipts and keys. Review a forward fix for database issues. Do not drop tables or reverse migrations containing saved data.
