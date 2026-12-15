# CareerOS v0.1 on an existing Supabase project

**Hold production until separately approved.** This procedure assumes a standard Supabase project URL, one existing owner, and exactly four recorded migrations. Use the approved PR head SHA. Run the blocks in order in the same fresh Windows PowerShell session. Stop on any error or mismatch. Never paste tokens or database passwords into commands, chat or Git.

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
    npm.cmd run build
    Assert-CareerOSExit
} finally {
    Remove-Item Env:VITE_SUPABASE_URL, Env:VITE_SUPABASE_PUBLISHABLE_KEY -ErrorAction SilentlyContinue
}
$Headers = (Get-Content -Raw -LiteralPath dist/_headers).Replace('https://*.supabase.co', $Origin)
Set-Content -LiteralPath dist/_headers -Value $Headers -Encoding Ascii
```

Keep this artifact private until deployment. A successful build checks the format only. Verify the origin and publishable key belong to the same project. Never use an administrator or legacy service-role key.

## 2. Inspect the target after approval for production access

First verify the [release checklist](deployment.md) on an isolated project, including Auth and a recovery rehearsal. For production require a verified independent pre-change backup, a rollback frontend, PostgreSQL 15+, pgcrypto available in `extensions`, and a migration role that owns the existing application objects. Verify public signup and anonymous sign-in are off and `careeros_private` is absent from exposed schemas. Stop other writes. Keep the existing owner and UUID.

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
supabase db push --linked --dry-run
Assert-CareerOSExit
```

**Stop here for review.** Exactly `20261214000100`, `20261215000100`, `20261215000200` and `20261215000300` must match in both columns. The dry run must list only the following files, in order.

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

Supabase database deployment does not publish this React app. Publish only the contents of `$Dir\dist` to the approved HTTPS static host. Apply equivalent response headers if it ignores `_headers`. Verify the exact Auth origin, private owner login, existing records, Today, reload and sign-out. Download and validate an encrypted-at-rest copy of the first signed export. Test restoration only on an isolated blank destination. On failure restore the prior frontend and preserve the database and keys. Never reverse the migrations by dropping tables.
