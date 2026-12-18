# Finish CareerOS v0.1 on Windows

Use this once for the prepared laptop, the existing **career-os** Supabase Free project and the approved Cloudflare Pages Free rollout. The old backup can stay locked. This procedure makes a **new** encrypted copy from the still-live four-migration database. It does not reset a password or recover an old archive. You can finish without ChatGPT.

**If the old window is waiting for “Existing baseline backup passphrase”, press Ctrl+C and wait for the normal PowerShell prompt.** If you have seen “Applying the seven reviewed migrations” or “Published site” in any run, skip to [If something stops](#if-something-stops). Never run two copies.

## 1. Before starting

- Keep this guide and the prepared release folder on the laptop. Do not edit the app or use another deployment process during the rollout. Keep the computer awake and connected. Close terminal recording and screen sharing.
- In your password manager generate and save **two different random passwords** of at least 20 characters each. Label them **A — CareerOS baseline** and **B — CareerOS signing key**. Use separate entries. Confirm you can retrieve both. Enter them only at the matching hidden prompts. Never put them in commands or share them.
- Have access to the existing Supabase account and the intended single Cloudflare Free account. Use a regular interactive Windows PowerShell window with Git and Node available. No administrator privileges, new Supabase project or CLI update are needed.

## 2. Run this one block when ready to go live

**This is the production command.** It can apply the seven reviewed migrations and publish the site. It finds your existing checkout from any starting directory and pins [the tested operator commit](https://github.com/fida-p/career-os/commit/ef7ef2b3c366241665bf08ffcd82857c4654179b). It does not merge anything. Copy the entire block, including the last brace, into PowerShell.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Old = '9037b0cde6d864487a0ad0bad393f955cdec73e7'
    $Release = 'ef7ef2b3c366241665bf08ffcd82857c4654179b'
    $Root = Join-Path $env:LOCALAPPDATA 'CareerOS'
    $Ready = @(Get-ChildItem -LiteralPath $Root -Directory -Filter 'release-*' | Where-Object {
        (Test-Path "$($_.FullName)\.git") -and
        (Test-Path "$($_.FullName)\dist\_headers") -and
        (Test-Path "$($_.FullName)\node_modules") -and
        ((git -C $_.FullName rev-parse --verify HEAD) -in @($Old, $Release))
    })
    if ($Ready.Count -ne 1) { throw 'Expected exactly one prepared release folder' }
    Set-Location -LiteralPath $Ready[0].FullName
    if ((git remote get-url origin) -cne 'https://github.com/fida-p/career-os.git') {
        throw 'Unexpected repository'
    }
    $Changes = git status --porcelain --untracked-files=all
    if ($LASTEXITCODE -or $Changes) { throw 'Cannot confirm a clean checkout' }
    if ((git rev-parse HEAD) -eq $Old) {
        git fetch origin test/careeros-v01
        if ($LASTEXITCODE) { throw 'Fetch failed' }
        git merge-base --is-ancestor $Release FETCH_HEAD
        if ($LASTEXITCODE) { throw 'Reviewed version missing from release branch' }
        git switch --detach $Release
        if ($LASTEXITCODE) { throw 'Checkout failed' }
    }
    if ((git rev-parse HEAD) -cne $Release) { throw 'Release verification failed' }
    node scripts/ship.mjs --deploy-v01-fresh-backup
}
```

### Follow the prompts in order

| Prompt or message | What to do |
| --- | --- |
| Temporary Node, Supabase CLI, Wrangler, link or build | Wait. Tools may take several minutes. Ignore CLI update notices. Use official sign-in if requested. |
| Baseline and seven-file dry run verified | No migrations have run yet. The backup will be made from the existing project. |
| Enter a new random backup passphrase | Enter **A**. Press Enter. Hidden typing is normal. |
| Re-enter the saved backup passphrase | Enter **A** again. Wait for “Encrypted application snapshot saved and verified”. |
| Unlock the NEW backup | Retrieve **A** from your password manager and enter it a third time. This checks that you can reopen the new file. |
| New random escrow passphrase and its confirmation | Enter **B** twice. Do not reuse A. |
| Cloudflare login, if requested | Use the official browser flow with the intended Free account. Use secure Windows keyring storage. Decline any paid upgrade or plaintext credential fallback. |
| Backup matches. Applying the seven reviewed migrations. | Let the process finish. Do not close PowerShell or launch another copy. |
| Published site | Save the exact HTTPS address privately. Wait for **Hosting verified** before continuing. |

The runner checks the four-version baseline, the exact seven-file plan, backup readback and live data match, closed signup, API restrictions, escrow storage and Pages account access. It checks the plan and source again before the database push. After migration it checks all eleven versions, access controls and historical data, saves an encrypted signing key and verifies the uploaded site. It never changes Auth URLs. No separate migration or upload command is needed.

## 3. After “Hosting verified”

1. Follow the printed Supabase dashboard link for **career-os → Authentication → URL Configuration**. Record the previous settings privately. Set **Site URL** to the exact printed production HTTPS origin. In **Redirect URLs** add that same exact origin if missing. Save and reopen the page to confirm. Avoid wildcards and preview domains. Preserve unrelated entries. Keep public signup and anonymous sign-in disabled.
2. Open the printed production site in a private browser window. Sign in with the existing owner email and password. Check Today and an existing record, then refresh. Repeat in a second browser or device. Sign out in the first and reload both. Only the first session should be locked. Sign out in the second. Do not create test records or run a restore on the live database.
3. Keep the new encrypted file from `%LOCALAPPDATA%\CareerOS\Backups` and the new encrypted file from `%LOCALAPPDATA%\CareerOS\KeyEscrow` in private, independent storage. Keep the passwords separate. The baseline covers the 17 application tables and schema. It excludes Auth accounts, Storage and outside files. Preserve access to the owner account.
4. From Settings download the first signed export to encrypted storage. Signed exports are readable by anyone with the file. Keep the signing key separate. See [recovery](recovery.md).

## If something stops

**Stop and note only the stage. Do not automatically run the deployment block again.** Keep all encrypted files and any published URL. Avoid printing credentials, records or raw logs. Do not reset the database, repair history, create another project or restore over live data.

- **Before the migration message** — This run has not pushed migrations. Inspect **Supabase → Database → Migrations**. The baseline should be exactly `20261214000100`, `20261215000100`, `20261215000200`, `20261215000300`. For a confirmed typo at a backup prompt, only after verifying this history and that all processes exited, correct the saved passwords and run the block from the start. It creates a separate file each time. A checksum, permissions, account, plan or data mismatch requires review first.
- **During migration, postflight, signing key escrow or Pages upload** — Do not repeat deployment. Some or all migrations may have committed. Check migration history and the Cloudflare Pages project list. Preserve the existing frontend, database and signing key. Have an administrator compare the recorded versions with the [migration files](../supabase/migrations) and the [read-only postflight query](../scripts/postflight.sql) before any forward fix. Never paste the signing key into a SQL editor.
- **Only the final hosted verification stopped after the URL appeared** — Check that Cloudflare shows a successful production deployment and that the displayed domain is active. The following check is **read-only**. In the same release directory, enter only the printed production HTTPS origin when asked. It rebuilds locally and verifies the served bytes, headers and Auth restrictions. It cannot migrate or upload. If it succeeds, continue with step 3. If it fails, keep the previous frontend and investigate the failing check.

```powershell
$Site = Read-Host 'Published CareerOS HTTPS origin'
node scripts/ship.mjs --check-pages $Site
```

If the release folder is missing or ambiguous, preserve every folder and see the [Windows deployment reference](windows-deployment.md) for the prerequisites. Do not mix its alternative migration steps with this guide.
