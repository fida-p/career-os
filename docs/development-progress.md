# CareerOS Development Progress

## Current handoff for v0.1 production

**The seven migrations and Cloudflare Pages publication are complete. Do not repeat deployment, baseline preparation or database push.** Earlier deployment instructions and stop messages below are historical. Keep the original encrypted snapshot and signing key escrow intact.

- The Windows operator ran the release from `d4a34ddab38687e6d52f5db601043d2c185ec1dd`. The runner confirmed backup integrity and source equality, preservation of historical data after the upgrade, encrypted signing key readback and hosting verification. The release commit passed all four CI runs, including 49 tests, 388 database assertions and the Windows tool check.
- Independent read-only verification found all eleven expected migrations. The reviewed postflight SQL returned true for owner presence, the 34 tables and RLS, 11 RPC checks, privileges and signing key state. Auth allows email only with signup closed. Anonymous profile access returned 401 and private schema access returned 406. The production sign-in page rendered. Its HTML and 14 assets passed exact byte and security header checks against a clean build with Windows checkout line endings.
- **Remaining owner steps** follow [After Hosting verified](finish-v01.md#3-after-hosting-verified). Dashboard sign-in is required to set or confirm the exact production origin in Site URL and Redirect URLs. Owner login, refresh, cross-device persistence and local sign-out still require verification. Keep independent encrypted copies of both recovery files, separate passphrases and a protected first signed export. Do not send account details or private records to the repository. No merge to main.

## Frontend refresh published and verified

**Production now serves the authenticated frontend from `4b3b470983f093b5eb9671729bb2eecd742b1138`.** The existing Cloudflare Pages Direct Upload project received one production upload. Cloudflare confirmed the reviewed commit on the production branch. The live HTML and all 16 assets matched the release build byte for byte and passed the security header checks. The signed-out UI passed accessibility checks in Chromium at 360 and 1280 pixels using the live assets fetched with TLS verification. The temporary Wrangler session was closed. No backend, database, Auth settings, dependency or main branch changes were made. The owner-only checks above remain unverified.

The release includes Today entry forms, routine presets, Quick guide, Field Notes and visual updates. All four GitHub workflow runs passed for the deployed commit. ESLint, TypeScript and 50 tests passed locally with three pg_virtualenv skips. The integration and recovery results below apply to the same frontend files. Windows CI accepts the reviewed src tree for --check-tools only. Do not repeat the original rollout or publish the sample client. The following preview notes are historical.

## v0.1 stabilization — Today capacity conflict

A later availability correction can leave existing scheduled tasks over the daily or weekly limit. The Today next-action selector now uses the existing read-only weekly snapshot and the same ceiling used by its chart. Missing capacity directs the owner to Settings; daily or weekly over-allocation directs the owner to the planner with the calculated excess. Saved tasks, review entries and actual study records are not changed. The task-specific Field Notes context follows the actual recommendation rather than an incompatible task.

Regression coverage includes lowered daily/weekly budgets, zero vs unset availability, exact limits, midweek capacity changes, completed tasks and recorded actual time. The disposable browser integration test now lowers the weekly capacity through the real RPC, verifies the warning and unchanged task records, restores capacity and verifies the task recommendation returns. No production or private data is used by the tests. The new over-capacity regression failed against the original model and passed with the fix. All 31 available dependency-free tests passed on the review copy; full lint, typecheck, build and browser/database integration were not rerun because the dependency cache and local database tooling were unavailable.

This isolated change does not alter Auth, schema, RPCs, dependencies or the existing release/deployment tools. Prior owner acceptance remains open. The full browser and hosted test suites must be validated before any publication. No rollout or migration is authorized by this change.

## Completion branch — learning evidence and career workflows

The separate `test/careeros-completion` review branch extends the stabilized v0.1 candidate with the assessment bank, linked competency evidence, mistake and corrective-practice journal, project milestones, career application timeline, interview records, period reviews and real-record study charts. Two additive migrations introduce private answer storage, owner-scoped records, replay-safe grading/evidence RPCs and archive v2. No live schema, Auth, frontend or original branch was modified. All 62 frontend tests and 411 database assertions passed on the initial upgrade commit `b0e2416bff15a7d3bd3851efa94314a5824ff74a`; follow-up commits must be checked independently. The existing browser harness is extended with new workflows but the full authenticated browser run is not yet verified. See [completion upgrade](completion-upgrade.md) for rollout requirements and unimplemented PRD scope.

## Local visual preview history after 844d20e

Pending owner review. The preview keeps the existing five destinations and adds a custom landscape on Today and sign-in, a new wordmark symbol, light and dark palettes, study task status icons and a selectable weekly chart. The Quick guide links setup, planning, study and review. The new `#learn/independent` route reuses the existing session form. No database, RPC, access control, dependency or release tooling changes. The preview uses a separate disposable sample client outside this checkout. Never publish the sample build. No production updates were made.

The local build, typecheck, lint, 46 tests and 388 database assertions passed. Three backup SQL tests skipped because pg_virtualenv was unavailable. The Chromium integration suite covered the guide, keyboard focus, chart, study, review, courses, export and recovery with isolated PostgreSQL and PostgREST. Two attempts hit the six-second browser timeout. All assertions passed in a separate copy with a 35-second timeout, keeping the original test settings. The sample dashboard also passed a 12-width overflow check from 360 to 1440 pixels. Confirm the visual direction before publishing any frontend changes. Keep the production deployment checkpoint above.

### Field notes in the local Today preview

Tech notes offers 12 multiple-choice questions with explanations and a short exercise. The first question matches the next scheduled task by title or topic when possible. The dashboard date rotates the selection among matches, or across the collection if there are no matches. Study tips offers six techniques with practice and a self-check. Arrows browse either collection. The selection survives a successful background refresh for the same task and date. Answers are temporary and do not change progress. All matching runs in the browser. No new service, dependency, storage or database change. The sample build remains outside the repository. No commit, push or publication.

Typecheck, lint, build and Pages configuration verification passed. The configured bundle produced a Vite size warning at 501.51 kB minified, 144.63 kB gzipped. Unit tests passed 49 with three pg_virtualenv skips. The isolated browser suite passed with the same 35-second timeout in a separate copy, including the answer and Study tips controls, 388 database assertions and recovery. The sample preview passed checks for all 36 answer choices, all six techniques, keyboard navigation, focus refresh, light and dark accessibility scans, twelve layout widths and no external requests.

### Faster data entry in the local preview

Today opens Add task, Log study and scheduled Log session in dialogs using the existing planner and learning forms. Saving refreshes Today after the existing RPC confirms the write. Tasks start at 30 minutes today, with duration and date shortcuts. Expand the task details for type, topic, deadline, goal and project. Capacity checks, linked history, prerequisites and explicit overrides still apply. Study logging requires the actual time, assistance, source and outcome. Optional notes, evidence and objectives expand in place. Linking another task resets completion and objective selection. New blank availability plans offer three editable weekly routines. No saved plan is replaced by a shortcut.

TypeScript, build, ESLint, Pages checks and 49 unit tests passed. Three backup SQL tests skipped without pg_virtualenv. The configured main bundle still triggers a Vite warning at 503.81 kB minified and 145.17 kB gzipped. The isolated browser run with a 35-second timeout in a temporary copy passed 388 database assertions, keyboard cancellation, linked and independent session writes, scheduling, signed export and cross-database recovery with full row comparison. The sample client passed layout checks at 11 widths from 360 to 1440 pixels, light and dark accessibility scans and task switching checks. Preview changes reset on refresh. No production, database schema, dependency or authentication changes. Pending owner review on local/study-desk. No commit, push or deployment.

## Completed

- Task 000: React and TypeScript initialization — Completed.
  - Project initialized with React 19, TypeScript, Vite, ESLint.
- Task 001: Foundation audit — Completed.
  - Verified project root, directory structure, package.json dependencies, TypeScript/Vite/ESLint configurations, .gitignore, and Git status.
  - Confirmed zero commits, no remote, clean configuration with no issues.
- Task 002: Development foundation — Completed.
  - Sanitized public commit: `03ed5e0` (chore: establish CareerOS development foundation).
  - Branch renamed to `main`.
  - .gitignore updated with .env exclusions and .env.example exception.
  - README.md replaced with CareerOS documentation.
  - AGENTS.md created with mandatory AI development rules.
  - .clinerules/01-project-rules.md created directing Cline to AGENTS.md and product documentation.
  - docs/development-progress.md created.
  - Validated: npm run lint passed, npm run build passed, working tree clean.
- Task 003: Master PRD integration — Completed.
  - Sanitized public commit: `916ad06` (docs: integrate CareerOS master product requirements).
  - Read complete Master PRD at `docs/product-requirements.md` (v1.0, 551 lines, Sections 1–13 + Appendices A–D).
  - Created `docs/requirements-tracker.md` with all 54 requirements (44 FR + 10 NFR), all marked Not Started.
  - Verified all FR-01 through FR-44 and NFR-01 through NFR-10 are represented exactly once with correct priorities.
  - Updated README.md with links to PRD, requirements tracker, and development progress.
  - Updated AGENTS.md to identify `docs/product-requirements.md` as master requirements reference.
  - No CareerOS application features implemented yet.
- Task 004A: Public repository privacy preparation — Completed.
  - Created verified private backup outside OneDrive (original PRD + git bundle).
  - Sanitized `docs/product-requirements.md` for public publication (generalized personal details).
  - Updated `README.md` for public portfolio positioning.
  - Strengthened `.gitignore` with environment/user data protections.
  - All 44 FRs, 10 NFRs, 11 workflows, 29 acceptance criteria preserved.
- Task 004B: Git history sanitization and public publication — Completed.
  - Git history sanitized: original private PRD commit replaced with sanitized version.
  - GitHub remote added: `https://github.com/fida-p/career-os.git`.
  - Published: `git push -u origin main` — branch `main` at `916ad06`, tracking `origin/main`.
  - Cline checkpoint refs excluded from publication.
  - No force push used.

## Reconciled baseline

The checkout matched origin/main at `7bd4b843898e2611116a02c604729ee0422019d2`. Task 005 documents are present. The app already includes the responsive authenticated shell, owner profile, goals, timezone, effective-dated capacity and settings. Roadmap foundation and import RPC are implemented through 011B. Earlier draft notices in the database and roadmap design notes describe those individual tasks.

The owner reports deployment of 20261214000100 and 20261215000100 through 20261215000300 and 249 passing assertions in [CI run 49567861707](https://github.com/fida-p/career-os/actions/runs/49567861707/job/152624942752). No production access was used to check that report. Local PostgreSQL with synthetic Auth fixtures reproduced 249 passing checks.

## Current checkpoint

**CareerOS v0.1 review candidate, 15 December 2026.** The owner authorized committing and publishing `test/careeros-v01` for pull request review against `main`. Merge and production deployment remain outside that authorization. The four baseline migrations are unchanged. The seven additive migrations from `20261215000350` through `20261215000800` have run only on disposable databases. See [deployment](deployment.md) for exact order and prerequisites.

The accelerated instruction authorized local implementation of all eight milestones. The import review and 011C checks preceded 011D. The [tracker](requirements-tracker.md) preserves all 88 IDs, priorities and releases. Local evidence covers 19 requirements, 18 are partial and 51 remain in the backlog. This is a review checkpoint ahead of release acceptance.

### Implemented workflows and decisions

1. **Roadmaps (011C and 011D).** Plan → Roadmaps reads the library and published versions. Paste or load a v1 document, preview the hierarchy, validate keys, links, mappings and cycles, inspect new and reused identities and compare criteria. Confirm import explicitly. The RPC serializes writes and checks the private receipt before the latest-version check. Retry an uncertain result with the identical document and request ID. Draft JSON is held in memory, so keep a private copy before reloading. Generate a new ID only for a new import. Activation is separate. Confirming a new primary pauses the previous one atomically. Pause, completion, archive and restore to paused retain snapshots and event history.
2. **Daily and weekly planning.** Plan uses local dates in the profile timezone and Monday–Sunday weeks. Each day has a budget and the lowest applicable weekly limit constrains a week with capacity changes. Edit, schedule, defer, cancel or complete tasks with revision checks. Prerequisites use completed tasks or explicitly mapped activity completions for the relevant roadmap membership. A reasoned override is available. Scheduling alone grants no credit.
3. **Study and progress.** Learn records actual minutes, resource links, draft notes, evidence, corrections and explicit outcomes. The database preserves previous entries and protects against duplicate session submissions. Task and activity completion carry no competency award.
4. **Revision.** Review keeps one next due date per version-specific topic membership and records attempts, reflections and reasoned overrides. The interval sequence in days is 1, 2, 4, 7, 16, 30, 30, 90. Partial recall halves the interval with a one-day minimum. Failed recall moves back one step and schedules tomorrow. Prior learning stays with its original version.
5. **Courses.** Learn → Courses supports manual providers, catalogs, version-pinned enrollments, activities, explicit curriculum mapping, scheduling, progress from required activities, subscriptions and dated opportunities. Provider credentials and external synchronization are outside this workflow.
6. **Today.** The owner-scoped database snapshot drives planned and actual minutes, the next action, tasks, reviews, course status, recent study and deadlines. No sample data is seeded.
7. **Backup.** Settings exports and validates signed versioned JSON, including private import receipts. [Recovery](recovery.md) requires a separately escrowed source key, an authorized empty target and explicit confirmation. The archive is readable plain text with a 16 MiB limit. Protect it independently and save external files separately.
8. **Deployment preparation.** README, public build variable template, static response headers, frontend CI workflow and release and recovery instructions are included. Auth stays locked without the intended Supabase configuration.

### Initial local verification before PR #1

- Node 24 with the lockfile passed lint, strict TypeScript, all 23 Node tests and the production build.
- PostgreSQL 17.12 passed all 385 pgTAP assertions across suites 001–009, including all 249 baseline checks. PostgREST 16.8 exercised real RLS and RPC authorization, invalid and expired tokens, concurrent import replay and stale appends, competing activations and capacity reservations, and idempotent sessions and reviews. An expected stale activation returns SQLSTATE 40001.
- A synthetic graph of 500 topics, 1,000 objectives and 2,000 prerequisites published in 1.76 seconds in that database run. The additive planner setting is scoped to the publication guard. See [local tests](local-db-tests.md) for the baseline timeout and limitations.
- Chromium exercised the production bundle with response headers, simulated Auth and real PostgREST. Coverage included owner denial, keyboard import, response loss and reload, version comparison, activation, capacity, blocked tasks, note persistence, time totals, review, course completion, subscription and expiry states, and backup validation. Selected screens passed automated axe and overflow checks at mobile or desktop width. One warm local Today navigation took 119 ms.
- A second isolated database with a different owner UUID and signing key accepted the signed recovery. All re-exported rows matched after ownership transfer. Tampering and repeat application were rejected. These checks used synthetic data only.

### Initial publication checks

The full working diff matched the locally tested review patch byte for byte before the documentation update. The patch applied cleanly to the baseline and reproduced all 98 files. The 88 requirement IDs, titles, priorities and releases matched the baseline. The publication review found no credentials, personal records, database dumps or unrelated files in the proposed changes. The blank configuration example is included in the deployment guide to keep environment files out of Git. No application, migration or test code changed after local verification.

### PR #1 release audit

**Production recommendation remains NO-GO pending the release checks below.** The review started at `a603214` on [PR #1](https://github.com/fida-p/career-os/pull/1). No hosted database, production Auth or deployment was accessed. Use the [Windows PowerShell procedure](windows-deployment.md) only with the approvals it describes.

| Migration suffix | Review outcome |
|---|---|
| 000350 | The planner setting affects only the existing publication guard. Immutable curriculum checks remain in force. |
| 000400 | Owner and profile lock, published version check, expected status and primary, unique active index and append-only status events verified. |
| 000500 | Owner-scoped profile lock, dated limits, prerequisite override, task revisions, final-state protection and task history verified. The original direct owner capacity grants still exist. |
| 000600 | Fixed stale session completion. Learn now sends the task revision and the RPC checks it under lock before a new write. A previously committed identical submission can still replay. Only this pending migration changed. Rebuild any disposable database that ran the earlier draft. |
| 000700 | Course edits use owner RLS and column grants. Version and activity creation use the authenticated RPC. Session-linked completions and version mappings retain history. |
| 000750 | Today uses invoker privileges and a single owner-scoped read. |
| 000800 | Export uses one snapshot. Restore checks the signature, target, locks, owner remapping and single-use recovery authorization. Trigger changes roll back on failure. Blank Settings forms now close as restore begins to prevent overwriting the recovered profile. |

A synthetic invalid key was embedded by the original Vite build even though the runtime rejected it. Vite now rejects malformed public configuration before bundling. A repeat build with a synthetic private marker produced no bundle and did not echo the marker. Source review and credential-pattern checks found no production credentials, personal records, environment files or database dumps in the proposed files. The public project URL and publishable key are intentionally browser-visible. Never supply a private key to Vite.

- Node 24 passed a clean install, lint, strict TypeScript, 24 Node tests and the production build. The npm audit reported zero known vulnerabilities at review time.
- PostgreSQL 17.12 passed 388 pgTAP assertions. With broad simulated API defaults, checks covered RLS on 34 tables, private helper restrictions, API grants and fixed search paths. The 11 public RPCs include nine security definers and two invokers. Privileged writes check owner access directly or through the locked learner helper. No client writes are granted to history, receipts or keys.
- Supabase CLI 2.84.2 ran the four baseline migrations on isolated local PostgreSQL. A dry run listed exactly seven pending files. Applying them preserved all 26 synthetic rows in 17 existing tables and the original import replayed. All 11 history entries matched. PowerShell 7.5.4 on Linux parsed and simulated the Windows command blocks with mocked external actions. Native Windows and real project linking remain unverified.
- PostgREST and Chromium passed with synthetic Auth. Coverage includes stale task conflicts without partial writes, duplicate submissions, a blocked restore retaining its key, browser confirmation, restored profile reload under a different owner UUID and comparison of all re-exported rows. Tests used disposable databases only. Real signup restrictions, token refresh, lost-password recovery, cross-device behavior, hosted timeouts and API schema exposure require separate verification.

### Staging checkpoint after f988c12

**NO-GO for a live release.** Keep the existing Supabase Free project and its owner. No production migration, merge, hosting or paid service has been authorized. Approval for read-only metadata checks is in place. The hosted account connection and independent backup verification are pending.

- The Windows operator reported lint, TypeScript, 24 Node tests and a production build passed at the audited commit. The seven pending SQL files remain unchanged. The isolated four-to-eleven rehearsal preserved 26 synthetic rows across 17 tables and replayed an import. It cannot establish the state of the hosted database.
- In separate disposable testing with PostgreSQL, Supabase Auth 2.188.1 and PostgREST 16.8, closed signup, denied non-owner and anonymous access, private schema exclusion, refresh, session revocation and an administrative password change preserving the owner UUID passed. Chromium at 1280 and 360 pixels exercised owner bootstrap, persistence across reloads and independent sign-ins, and local sign-out against the local services. The UI ran through Vite preview. Wrangler 4.173.1 separately served the static build with scoped headers in its Pages emulator. These were local rehearsals with synthetic data.
- The standard CI build intentionally permits missing settings. Use `npm run build:pages` for static releases and [the automated preflight](windows-deployment.md) before the seven-file upgrade. The new release tests exercise synthetic settings, a real static build, simulated HTTP responses and, where pg_virtualenv is available, the SQL probe. Check the exact PR head in Actions for current results. Native Windows execution of the new scripts, CLI linking, hosted Auth and Cloudflare delivery are unverified.
- The first CI run at `a983cc7` passed 28 of 29 Node tests, including the scoped Pages build. The disposable PostgreSQL cluster inherited SQL_ASCII and stopped while parsing the existing Unicode validation rules. The test now creates a UTF-8 database explicitly. The SQL migrations are unchanged.
- Both push and PR workflows passed on code commit `c30e9e61adefde56a4de3df8ef8c42dc5b42e365`. [Frontend checks](https://github.com/fida-p/career-os/actions/runs/49824009909) passed ESLint, TypeScript, 29 Node tests with zero skipped, the synthetic Pages build and the standard build. The SQL probe accepted the four-file baseline and detected missing history, missing owner and an unsafe grant. [Database Security Tests](https://github.com/fida-p/career-os/actions/runs/49824009796) passed all 388 assertions across nine files. Only this checkpoint changed after those runs.
- Next verify the existing project with read-only checks. Confirm an independent encrypted pre-change backup, restore evidence and the previous frontend before requesting migration approval. The signed exporter becomes available only after migration 00800. Escrow its key separately. Obtain distinct hosting approval for the Free Pages upload and live owner verification. Keep all synthetic writes and restore tests off the existing project.

### Release preparation after 42a9724

**Hold production.** The operator independently confirmed project health, Free tier, PostgreSQL 17.12, the four-version history, `careeros_baseline_ok`, owner presence, RLS, grants and the seven pending migrations. The Supabase connection is installed, but the current session cannot call its project tools and its cloud computer is offline. No live query, backup, setting change, migration or deployment was performed by this session.

- The reviewed order is 000350 import performance, 000400 lifecycle, 000500 planner, 000600 learning, 000700 courses, 000750 Today and 000800 backup. The [Windows procedure](windows-deployment.md) lists the exact filenames. The preparation script now verifies all eleven Git blob IDs from `42a9724`, allowing CRLF checkouts. There are no changes to migrations, application code, UI, dependency versions or requirements.
- The Windows command `npm.cmd run release:prepare` checks hosted Auth and Data API restrictions, runs the read-only baseline check and migration dry run, builds the scoped Pages artifact and takes an [encrypted application backup](recovery.md). This includes all 17 application tables and the reviewed schema. It excludes Auth accounts, secrets, external files and platform settings. The ordinary `release:check` remains metadata-only.
- The first test run exposed a port conflict between disposable PostgreSQL servers. Running those tests sequentially fixed it. All four workflows passed at `2caa1d319033331f65cecf1902beaa2da315f423`. [Frontend checks](https://github.com/fida-p/career-os/actions/runs/49828879945) passed lint, TypeScript, builds and 32 tests with zero skipped. These included tamper and password rejection, a two-cluster encrypted restore with a published example roadmap, receipt and precise JSON number, and SQL drift checks. [Database tests](https://github.com/fida-p/career-os/actions/runs/49828879845) passed 388 assertions. Only documentation changed after this run.
- Next run the private Windows preparation from the reviewed head while writes are paused. Native Windows, live CLI sign-in, hosted API restrictions, private backup readback, previous frontend availability and the Cloudflare Free account are unverified. Never send backup files, passphrases, keys, identities or terminal logs to chat or GitHub. A synthetic recovery exercise cannot verify a particular live archive.
- After these checks request explicit approval for the seven migrations and separately scoped permission for any exact Auth origin change, Free Pages publication and owner login verification. Confirm the 11-version history and arrange secure signing key escrow before the frontend switch. Keep existing data if any step fails. No merge is authorized.

### Deployment authorized for the db98cd8 application

The owner confirmed private backup readback and separate passphrase storage, Windows tests (30 passed and two Linux-only skips), hosted Auth and API checks, dry run and build. Authorization covers exactly seven migrations on the existing project, Free Pages hosting, the required Auth URL configuration and verification. It excludes merging, destructive operations and costs.

- Last independent hosted check returned `careeros_baseline_ok` with the four original versions. The private API exclusion, closed signup, anonymous denial and the production build also passed in the release workspace. No migration or publication occurred during that check.
- Use the prepared Windows checkout for [the one-time operator command](windows-deployment.md). The Supabase CLI preserves the exact version IDs. The connector migration action does not accept an explicit version. The cloud CLI lacked login and direct database connectivity. The cloud environment subsequently went offline. The existing Windows session already completed the linked dry run.
- At `d990ce0` all four workflows passed, including [34 Node tests](https://github.com/fida-p/career-os/actions/runs/49838813149) and [database security tests](https://github.com/fida-p/career-os/actions/runs/49838813438). The disposable postflight checked all eleven versions and historical digest preservation, then rejected an anonymous RPC grant. The follow-up pins Direct Upload to Pages and checks encrypted file readback with a random test value before migration. Check Actions on the final head. Real Windows execution, account login, signing key escrow, publication, Auth URL configuration and owner smoke tests remain unconfirmed.
- On resume inspect live history and the reported stage first. Never repeat a partially completed deployment. Leave the database and keys intact on failure. Keep the exact production URL out of preview configurations. No change to the approved frontend or the eleven SQL migration files was needed.

### Windows checkout stop at 5900224

The first Windows deployment attempt reached the checkout check and exited before Supabase CLI initialization. A fresh hosted history read confirmed the original four versions. No migrations, key retrieval, Cloudflare creation or publication occurred in that attempt. Existing authorization remains in force for the original release scope.

The original message covered platform, Node major version, Git, file integrity and local temporary storage. The exact failing condition on the laptop is unknown. Preparation could succeed on another Node major while deployment required Node 24. The operator tool now identifies each failing check separately. On Windows it can run under a temporary official Node 24.22.3 with bundled npm, verified by SHA-256. It retains all source, backup and database gates. No application or migration changed.

Both official Windows archive digests and expected executable paths were verified. The checkout-only command passed on Node 24 in a shallow Git clone with CRLF files, a detached head and a path containing spaces. The runner rejected dirty and incomplete checkouts. Lint, TypeScript, build and 33 local tests passed with three platform-specific skips. Consult Actions at the release branch head for complete results. Native Windows execution, live migration, escrow and publication still need verification. Inspect live history before any further attempt following a stop.

### Windows Node download stop at f04752d

The laptop reported Node 26.15.0 on Windows x64. The temporary runtime download stopped before the archive integrity check, any database push or publication. Hosted history still showed four baseline versions. The original network cause is unknown. The new launcher uses Windows curl with HTTPS-only redirects and a PowerShell fallback for selected connection and HTTP errors. It checks the same pinned SHA-256 before extraction. A certificate or integrity failure stops the rollout.

In Linux testing both curl and PowerShell fetched the Windows x64 ZIP from the official Node endpoints and matched the pinned digest. Lint, TypeScript, build and 34 tests passed with three environment-specific skips locally. Check Actions on the current head for the full suite. The next run requires the existing prepared Windows checkout. No application or migration files changed. Native Windows network access, deployment, escrow, Auth origin configuration and live owner testing remain unverified.

### Windows Supabase CLI stop at 0453804

The laptop verified Node 24.22.3, the checkout and migration hashes. It stopped after announcing the CLI download. The old combined message cannot identify the exact failure. A read-only hosted history check still showed the four baseline migrations. No production change or Pages upload occurred in this attempt.

The runner now uses Windows curl for the official Supabase CLI 2.84.2 archive, checks its pinned SHA-256 before extracting only supabase.exe and reports separate download, integrity, extraction, version, login and project-selection stages. Certificate and digest failures stop the run. The temporary Node process uses system trust and environment proxy support. On Windows, `node scripts/ship.mjs --check-tools` verifies the checkout, Supabase CLI and Wrangler 4.173.1 without account login, project access, secrets or deployment. Only `--deploy-v01` can proceed to the hosted gates.

In Linux tests both official Windows archives matched their pinned digests and extracted with the expected executable architecture. Corrupt archives and TLS failures were rejected. Lint, TypeScript, the production build and 36 local tests passed with three environment skips. See Actions on the branch head for CI. No approved app, dependency or migration contents changed. The remaining deployment needs the prepared laptop, encrypted backup and a separate escrow passphrase. After any stop inspect the stage and hosted history before another attempt. Do not repeat a database push after migration.

### Historical handoff — prepared Windows checkout, before production migration

Use [Finish CareerOS v0.1 on Windows](finish-v01.md) for the remaining owner steps. The existing laptop reached the backup prompt on `9037b0c` after tool, project, Auth, scoped build and link checks. The last read-only hosted check found a healthy project with just the four original migrations. A fresh, independently unlockable baseline is required. No production migration, signing key export, Cloudflare publication, Auth URL change or live owner smoke test has been confirmed. Do not merge or use paid services.

The pinned [operator commit](https://github.com/fida-p/career-os/commit/ef7ef2b3c366241665bf08ffcd82857c4654179b) adds an explicit fresh-backup rollout for that prepared laptop. It keeps old files, requires one new archive and authenticates it again before proceeding. The same data, target, access and deployment gates still apply. The separate Pages check performs no upload or migration. The app, all eleven migration files, preflight SQL, postflight SQL, archive format and dependencies are unchanged from `9037b0c`. The guide fetches the review branch and runs the pinned operator, even when a documentation commit follows.

- All four push and PR workflows passed for `ef7ef2b`. [Frontend and Windows](https://github.com/fida-p/career-os/actions/runs/50080680160) passed 42 tests without skips, lint, types, production build and Windows tool checks from Node 26.15.0 through temporary 24.22.3, Supabase CLI 2.84.2 and Wrangler 4.173.1. [Database security](https://github.com/fida-p/career-os/actions/runs/50080680143) passed 388 assertions.
- Local lint, types, build and 39 tests passed, with three environment skips. A separate PowerShell clone rehearsal verified folder discovery, pinned checkout from the previous version and checkout verification when already updated. A disposable Linux rehearsal used synthetic data, stubbed external commands and HTTP, real terminal prompts and real encryption. It preserved the old file, rejected an incorrect plan, wrong password and digest drift before simulated push, blocked publication after a failed postflight, detected a bad hosted header and passed the success and read-only verification paths. This did not exercise real accounts or production writes.
- The existing approval covers the seven reviewed migrations, Free Pages publication, required Auth URLs and verification. The operator must locally secure both passwords and sign in. After any interruption, inspect actual history and stage first. If migration may have started, preserve the database, keys and hosting state and never rerun the rollout blindly. The owner should finish the exact Auth URLs, cross-session checks and protected export in the guide. General audit and deferred work below remain separate from this one-time procedure.

### Windows CLI timeout after successful backup preparation

The operator reported a new encrypted snapshot with verified readback on the laptop. An earlier Cloudflare login timed out before migration. A later run on `9037b0c` stopped at the Supabase CLI download with curl 28. A read-only recheck still showed a healthy project with the four original migration versions. The latest attempt did not reach account selection, database changes or publication. Retain the verified backup and both separately saved passphrases.

The launcher now caches the official Node 24.22.3 and Supabase CLI 2.84.2 archives under `%LOCALAPPDATA%\CareerOS\ToolCache`. Every use requires the pinned SHA-256. Only the public archives are cached. Executables are extracted temporarily. For eligible curl transport failures the CLI download uses Windows PowerShell with the system proxy and a bounded timeout, accepting only the official GitHub HTTPS asset redirect. TLS or digest failures stop the run. A partial download cannot replace a verified archive.

Local verification on Linux included 13 passing release tests and lint on the changed scripts and tests. A PowerShell download of the official x64 CLI matched the pinned SHA-256 in memory. Check Actions on the new head for Windows tool and database checks. No app or migration files changed. From a clean, updated prepared checkout, use `node scripts/ship.mjs --deploy-v01` once with the existing verified snapshot. It must unlock and match the source before any migration. If the tool stops, inspect actual history first. Live migration, key escrow, Pages upload, Auth URLs and owner verification remain pending.

### Final preflight stop on Windows at cd6de2e

The laptop reached the final preflight after the download fallback, checkout, backup unlock and source match, escrow storage probe and Cloudflare account checks. A separate read-only check found the four original migration versions and returned `careeros_baseline_ok`. The affected run stopped before the production database push. No migration, real signing key escrow, publication, Auth URL configuration or owner session verification has been confirmed.

Reproduced an argument handling defect with the pinned Supabase CLI 2.84.2. The deployment runner supplied the full preflight and postflight SQL as positional arguments. Both files start with `--` comments that the CLI rejected as unknown flags. The combined stop message could not distinguish the failure from a changed plan. The corrected runner uses an absolute `--file` argument for both checks, retains strict single-row result validation and identifies individual stop stages. No SQL, app, migration, backup or credential code changed. The earlier simulated CLI did not parse flags, so it missed this defect.

On isolated PostgreSQL 17.12 with TLS and synthetic data, the real CLI rejected both old calls. The new calls passed. A full local CLI rehearsal verified the encrypted snapshot, exact seven-file dry run, seven-file push, postflight, all eleven versions, historical digest and signing key encryption. The upgraded database failed the four-version preflight as expected. The local suite passed 41 tests with three environment skips. Lint on both changed JavaScript files and the production build passed. See Actions on this commit for Windows and full CI. These local tests used a loopback database in place of the hosted link.

Use the updated runner with `node scripts/ship.mjs --deploy-v01` once in the prepared checkout with the existing verified backup. Stop and review any failure, including actual live history, before continuing. Never repeat a push after a partial deployment. After hosting verification, follow [the final Auth and owner checks](finish-v01.md#3-after-hosting-verified). Do not run the fresh-backup block for an already prepared release.

### Prepared project and hosted checks stop at 45846bf

The prepared laptop stopped after project selection and before the backup prompt or database push. This stage grouped the local build configuration with three network requests, so the exact laptop failure remains unknown. A read-only production check showed the four baseline versions, `careeros_baseline_ok`, email-only Auth with signup closed, anonymous access denied (401 / 42501), and private schema exclusion (406 / PGRST106). Both the original and revised hosted checks passed from the review environment. No hosted settings changed.

The operator now distinguishes local configuration, Auth connectivity, Auth policy, anonymous denial and private schema checks at each phase. Each GET has a 30-second timeout and may retry once after a recognized transient connection failure before a response. HTTP responses, redirects, TLS validation failures, policy mismatches and all database and publication operations have no new retries. Only controlled labels and HTTP status or allowlisted connection codes reach the stage message. No URL, API key or response body is needed in a report.

Local lint on the modified scripts and tests, production build and 44 tests passed with three environment skips. Check CI for full results. The existing prepared laptop should continue with the updated runner and `--deploy-v01` using its verified backup. Review any stop against the current hosted history before another attempt. No production upgrade, escrow, publication or final owner verification was confirmed at this checkpoint.

### Backup authentication and source comparison stop at 3e4081a

The prepared Windows run passed the hosted checks, build and link, then stopped at a combined backup gate before escrow or migration. A separate read-only check confirmed the four original versions and returned `careeros_baseline_ok`. This does not prove the laptop file can be unlocked or matches the live data. The original failure could have occurred during input, file access, decryption, validation, SQL execution or comparison. Preserve all encrypted files. Never assume a typo or replace a snapshot to clear a mismatch.

The runner identifies the selected baseline filename locally and separates file reads, hidden input, authenticated decryption and integrity, schema, query, digest format and data comparison. The initial, final and postflight comparisons still require exact equality. No new retries, SQL, migrations, app changes or credential storage. For a standalone read-only check on the prepared Windows checkout use `node scripts/ship.mjs --check-backup`. It verifies the existing project, hosted restrictions, backup and four-version baseline against the source, then exits before escrow, Cloudflare or migration. The approved existing-backup deployment mode also enforces backup validation before requesting the separate escrow passphrase. Stop on any failure and share only its stage. Follow [the final checks](finish-v01.md#3-after-hosting-verified) after verified publication.

Changed-file lint, the production build and 46 local tests passed. Three database tests require pg_virtualenv and were skipped locally. An isolated rehearsal with synthetic encrypted data and mock CLI, project and prompt verified one baseline query, one digest comparison and exit without escrow, push or publication. See Actions for full CI. The laptop backup, upgrade, escrow, hosting, Auth URLs and owner sessions remain unconfirmed for this release attempt.

### Historical pre-release checklist

1. Check out `test/careeros-v01` and inspect `git status -sb`, `git diff 7bd4b84...HEAD` and `git diff --check 7bd4b84...HEAD`.
2. Use Node 24 and run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. For Linux or WSL follow [local database setup](local-db-tests.md), then run `npm run test:db` and `npm run test:browser` separately. Each test provisions its own cluster. No existing server is needed.
3. Review the new SQL, especially privileged recovery functions, grants, exposure and RLS. Check the pull request for the Database Security Tests and Frontend checks results for this commit. Local results above are independent of GitHub Actions. Verify real Auth, disabled signup, recovery, refresh, isolation between accounts, and cross-device persistence in an isolated environment with real Auth. Never run synthetic tests against the personal database.
4. Verify WCAG 2.2 AA manually, cold performance on target hardware, gateway size limits, timezone boundaries, free-tier capacity, secure key escrow and a recovery rehearsal. Review remaining partial scope, including effective profile history, milestones, separate skills, practice resources and commitments. Preserve history and defer destructive operations. Keep later adaptive learning, assessments, analytics, career, credentials and mentor work in the tracker.
5. Obtain separate owner approval before further significant changes, merging, access beyond approved read-only checks, migrations, deployment or any cost. Follow the [release checklist](deployment.md) for backup, rollback and configuration.
