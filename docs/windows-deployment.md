# CareerOS v0.1 on an existing Supabase project

**Hold production until separately approved.** This procedure assumes a standard Supabase project URL, one existing owner, and exactly four recorded migrations. Use the approved PR head SHA. Run the blocks in order in the same fresh Windows PowerShell session. Stop on any error or mismatch. Never paste tokens or database passwords into commands, chat or Git.

## Automated preflight before any migration

From a clean checkout of the reviewed branch with the dependencies below installed, put only the public project settings shown in [deployment](deployment.md) in the ignored `.env.local`. With read access approved, run this once in Windows PowerShell.

```powershell
npm.cmd run release:check
```

Use the official CLI sign-in if prompted. The command requires exactly one accessible project named `career-os`. It checks the project origin and public key, closed signup, email-only login, anonymous profile denial, private schema exclusion, the four-version baseline, owner presence, selected RLS and grant checks, PostgreSQL and pgcrypto prerequisites, and the exact seven-file dry run. It uses a temporary CLI link and requests no learning records or owner credentials. It builds a local `dist` after the checks. It never applies SQL migrations or publishes the site.

Stop on failure. Check the account and the reported condition without sharing CLI logs or secrets. A pass still requires review of the actual target, Auth URLs, schema drift and a verified backup. The manual blocks below use a fresh clone and persistent local link for an approved rollout. The preflight is for the four-migration state only.

## 1. Prepare the release locally

Install Git, Node 24 with npm and the official [Supabase CLI 2.84.2](https://github.com/supabase/cli/releases/tag/v2.84.2) on PATH. Use a fresh clone so old environment files, linked projects and builds cannot leak into the release. The project reference is the identifier in the dashboard URL. Only the project's public `sb_publishable_` key belongs in the build.

```powershell
$ErrorActionPreference = 'Stop'
function Assert-CareerOSExit {
    if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE). Stop here." }
}
$Sha = (Read-Host 'Approved 40-character PR head SHA').Trim()
$Ref = (Read-Host 'Existing Supabase project reference').Trim()
if ($Sha -cnotmatch '^[0-9a-f]{40}$' -or $Ref -cnotmatch '^[a-z0-9]{20}$') { throw 'Check SHA and project reference' }
$Dir = Join-Path $env:TEMP ("careeros-" + [guid]::NewGuid())
git clone --single-branch --branch test/careeros-v01 https://github.com/fida-p/career-os.git $Dir
Assert-CareerOSExit
Set-Location -LiteralPath $Dir
if ((git rev-parse HEAD) -cne $Sha) { throw 'Branch differs from the approved commit' }
if ((node --version) -notmatch '^v24\.') { throw 'Use Node 24' }
if ((supabase --version) -ne '2.84.2') { throw 'Check CLI version' }
npm.cmd ci
Assert-CareerOSExit
$Origin = "https://$Ref.supabase.co"
try {
    $env:VITE_SUPABASE_URL = $Origin
    $env:VITE_SUPABASE_PUBLISHABLE_KEY = (Read-Host 'Public sb_publishable_ key').Trim()
    if ($env:VITE_SUPABASE_PUBLISHABLE_KEY -cnotmatch '^sb_publishable_[A-Za-z0-9_-]+$') { throw 'Invalid publishable key' }
    npm.cmd run build:pages
    Assert-CareerOSExit
} finally {
    Remove-Item Env:VITE_SUPABASE_URL, Env:VITE_SUPABASE_PUBLISHABLE_KEY -ErrorAction SilentlyContinue
}
```

Keep this artifact private until deployment. The Pages build verifies the public configuration format and scopes the response policy to the selected origin. Verify the origin and publishable key belong to the same project. Never use an administrator or legacy service-role key.

## 2. Inspect the target after approval for production access

First verify the [release checklist](deployment.md) in isolation, including Auth and a recovery rehearsal. For production require a verified independent pre-change backup, a rollback frontend, PostgreSQL 15+, pgcrypto available in `extensions`, and a migration role that owns the existing application objects. Verify public signup and anonymous sign-in are off and `careeros_private` is absent from exposed schemas. Stop other writes. Keep the existing owner and UUID.

Use the CLI's interactive login and password prompts. The init command creates local CLI configuration. Do not run a local database reset, seed, test suite or history repair against this project.

```powershell
supabase init
Assert-CareerOSExit
supabase login
Assert-CareerOSExit
supabase link --project-ref $Ref
Assert-CareerOSExit
supabase migration list --linked
Assert-CareerOSExit
supabase db query --linked --file scripts/preflight.sql -o csv
Assert-CareerOSExit
supabase db push --linked --dry-run
Assert-CareerOSExit
```

**Stop here for review.** Require the SQL result `careeros_baseline_ok`. Exactly `20261214000100`, `20261215000100`, `20261215000200` and `20261215000300` must match in both columns. The dry run must list only the following files, in order.

```text
20261215000350_import_performance.sql
20261215000400_roadmap_lifecycle.sql
20261215000500_planner.sql
20261215000600_learning.sql
20261215000700_courses.sql
20261215000750_today.sql
20261215000800_backup.sql
```

If earlier SQL was applied manually and the history is missing, stop for reconciliation. Never force inclusion, rerun baseline SQL or mark a migration applied based solely on file names. A project with an earlier draft of migration 00600 needs separate review because the final session RPC requires a task revision.

## 3. Apply only after separate migration approval

Verify the target reference one last time and confirm only the seven reviewed files at the interactive prompt. Each file has its own transaction. If a later file fails, earlier ones may have committed. Stop, inspect history and arrange a forward fix. Keep the previous frontend active.

```powershell
if ((Get-Content -Raw -LiteralPath supabase/.temp/project-ref).Trim() -cne $Ref) { throw 'Wrong project' }
if ((git rev-parse HEAD) -cne $Sha) { throw 'Wrong release' }
if (git status --porcelain -- supabase/migrations) { throw 'Migration directory changed' }
Assert-CareerOSExit
supabase db push --linked
Assert-CareerOSExit
supabase migration list --linked
Assert-CareerOSExit
```

Verify that all 11 versions match. Have the authorized administrator securely escrow the new signing key using [the recovery guide](recovery.md). Keep the recovery key slot unprovisioned on the live source.

## 4. Switch the frontend only after hosting approval

Use Cloudflare Pages **Free** with Direct Upload. Verify the signed-in account, approved project name and free tier. Keep a copy of the previous static release. After migration and hosting approval, upload only the contents of `$Dir\dist` to the approved Pages production project. Include `_headers` at the root. Leave Workers, Functions, automatic Git builds and paid options off. Never connect a PR preview to the live database.

1. Confirm the final HTTPS origin in Supabase Auth Site URL and the redirect allowlist. Avoid wildcard previews. Check that the home page and assets return 200, CSP permits only self and the project for connections, framing is denied and the referrer policy is no-referrer.
2. After approval for a live session, the owner signs in directly in a private browser. A first sign-in can create a profile. Verify Today and an existing record after reload and in a second independent session. Sign out of the first, reload both and confirm only the first is locked. Sign out of the second. Do not capture passwords, tokens, screenshots or record values. Keep test writes, signup attempts and password recovery on disposable systems.
3. Save the first signed export in encrypted storage. Verify recovery only on a separate empty destination. On failure switch back to the prior frontend and preserve the database, history and keys.
