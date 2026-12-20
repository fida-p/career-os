// One-time operator tool. No changes on import or without the explicit release argument.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomBytes, createCipheriv, createDecipheriv, scryptSync } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { backup, reviewedSchema, hiddenPrompt, openSnapshot, snapshotQuery } from './baseline-backup.mjs'
import { checkHosted, checkPlan, curlArchive, executable, runCli, selectProject, toolCache, transportFailure, verifiedArchive } from './preflight.mjs'
import { buildPages, publicConfig } from './pages.mjs'

const approved = 'db98cd87095df4490b683b4e7dfa44f16bf40640'
const read = file => readFileSync(file, 'utf8')
function requireSafe(ok) {
  if (!ok) throw Error('Release gate failed.')
}

function keyFor(password, salt) {
  return scryptSync(password, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 })
}

export function encryptKey(secret, password) {
  requireSafe(/^[a-f0-9]{64}$/.test(secret) && password.length >= 20)
  const salt = randomBytes(16)
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyFor(password, salt), nonce)
  cipher.setAAD(Buffer.from('CareerOS signing key v1'))
  return Buffer.concat([salt, nonce, cipher.update(Buffer.from(secret, 'hex')), cipher.final(), cipher.getAuthTag()])
}

// Administrator recovery only. Never log the return value.
export function decryptKey(bytes, password) {
  requireSafe(bytes.length === 76)
  const cipher = createDecipheriv('aes-256-gcm', keyFor(password, bytes.subarray(0, 16)), bytes.subarray(16, 28))
  cipher.setAAD(Buffer.from('CareerOS signing key v1'))
  cipher.setAuthTag(bytes.subarray(-16))
  return Buffer.concat([cipher.update(bytes.subarray(28, -16)), cipher.final()]).toString('hex')
}

// Repeat the exact backup serialization, returning only its digest. Check history separately.
export function fingerprint() {
  const sql = snapshotQuery().split('\n').filter(line =>
    !line.includes('supabase_migrations.schema_migrations') && !line.startsWith('= array[')).join('\n')
  return sql.replace('select payload, encode', 'select encode')
}

export function preparedConfig(folder, ref) {
  const origin = 'https://' + ref + '.supabase.co'
  requireSafe(read(join(folder, '_headers')).includes("connect-src 'self' " + origin))
  const assets = join(folder, 'assets')
  const keys = new Set()
  for (const file of readdirSync(assets).filter(f => f.endsWith('.js'))) {
    const js = read(join(assets, file))
    if (js.includes(origin)) for (const k of js.match(/sb_publishable_[A-Za-z0-9_-]+/g) ?? []) keys.add(k)
  }
  requireSafe(keys.size === 1)
  const env = { VITE_SUPABASE_URL: origin, VITE_SUPABASE_PUBLISHABLE_KEY: [...keys][0] }
  publicConfig(env)
  return env
}

function shell(file, args, cwd, interactive = false, env = process.env) {
  return execFileSync(file, args, { cwd, env, encoding: 'utf8', stdio: interactive ? 'inherit' : 'pipe' })
}

function installWrangler(dir) {
  stage = 'Wrangler installation with bundled npm'
  const npm = join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
  const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' }
  for (const k of Object.keys(env)) {
    if (/^(SUPABASE_|VITE_|PGPASSWORD|CLOUDFLARE_API_|CF_API_)/i.test(k)) delete env[k]
  }
  const node = (args, interactive) => shell(process.execPath, args, dir, interactive, env)
  node([npm, 'install', '--prefix', dir, '--ignore-scripts', '--no-fund', '--no-audit', 'wrangler@4.173.1'])
  const wrangler = (args, interactive = false) =>
    node([join(dir, 'node_modules/wrangler/bin/wrangler.js'), ...args], interactive)
  stage = 'Wrangler version check'
  requireSafe(wrangler(['--version']).trim().split(/\s+/).includes('4.173.1'))
  return { wrangler, env }
}

function cloudflare({ wrangler, env }) {
  const name = 'career-os-' + randomBytes(5).toString('hex')
  stage = 'Cloudflare account lookup'
  const account = () => JSON.parse(wrangler(['whoami', '--json']))
  let user
  try { user = account() } catch {
    stage = 'Cloudflare browser login'
    wrangler(['login', '--use-keyring', '--scopes', 'account:read', 'user:read', 'pages:write'], true)
    user = account()
  }
  stage = 'Cloudflare account selection'
  const accounts = user.accounts?.filter(a => !env.CLOUDFLARE_ACCOUNT_ID || a.id === env.CLOUDFLARE_ACCOUNT_ID)
  requireSafe(user.loggedIn && accounts?.length === 1 && /^[a-f0-9]{32}$/.test(accounts[0].id))
  env.CLOUDFLARE_ACCOUNT_ID = accounts[0].id
  stage = 'Cloudflare Pages access'
  const projects = () => JSON.parse(wrangler(['pages', 'project', 'list', '--json']))
  requireSafe(!projects().some(p => p['Project Name'] === name))
  return folder => {
    // Wrangler 4.173.1 uses --force here to select Pages instead of Workers delegation.
    // Creation must succeed before upload. Never reuse an existing site.
    wrangler(['pages', 'project', 'create', name, '--production-branch', 'production', '--force'])
    wrangler(['pages', 'deploy', folder, '--project-name', name, '--branch', 'production', '--commit-hash', approved, '--force'])
    const project = projects().find(p => p['Project Name'] === name)
    const host = project?.['Project Domains']?.split(', ').find(x => /^career-os-[a-f0-9]{10}(-[a-z0-9]+)?\.pages\.dev$/.test(x))
    requireSafe(project?.['Git Provider'] === 'No' && host?.startsWith(name))
    return 'https://' + host
  }
}

export async function verifySite(site, folder, origin, get = fetch) {
  const files = ['index.html', ...readdirSync(join(folder, 'assets')).map(x => 'assets/' + x)]
  for (const file of files) {
    const path = file === 'index.html' ? '/' : '/' + file
    const result = await get(site + path, { redirect: 'error', signal: AbortSignal.timeout(20000) })
    requireSafe(result.status === 200)
    requireSafe(Buffer.from(await result.arrayBuffer()).equals(readFileSync(join(folder, file))))
    const csp = result.headers.get('content-security-policy') ?? ''
    requireSafe(csp.split(';').some(s => s.trim() === "connect-src 'self' " + origin))
    requireSafe(result.headers.get('x-frame-options') === 'DENY' && result.headers.get('referrer-policy') === 'no-referrer')
  }
}

let stage = 'Windows platform'

// A checkout created by release:prepare can be running a different Node major.
// Use the official Node 24 zip only for this process. Keep the installed runtime intact.
const runtimeVersion = 'v24.22.3'
const archives = {
  x64: 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f',
  arm64: 'b3cc74a295b39d4f273271e96f58c06dd2b35757ca12abec64c7d0598b434f14',
}

export function runtimeReady(version, npmPresent) {
  return version.startsWith('24.') && npmPresent
}

export function verifyRuntime(bytes, arch) {
  requireSafe(createHash('sha256').update(bytes).digest('hex') === archives[arch])
}

// Only fixed official release URLs. Curl uses the Windows trust store and HTTPS
// redirects. PowerShell can also use the system proxy when curl cannot connect.
// Both paths return to the same mandatory hash check before extraction.
export function downloadRuntime(dir, arch, system32, run = spawnSync) {
  requireSafe(Object.hasOwn(archives, arch))
  const file = 'node-' + runtimeVersion + '-win-' + arch + '.zip'
  const opts = { cwd: dir, stdio: 'pipe', encoding: 'utf8', windowsHide: true, timeout: 200000 }
  const code = curlArchive(dir, system32, 'https://nodejs.org/dist/' + runtimeVersion + '/' + file,
    'node.zip', run)
  if (code === 0) return 'node.zip'
  stage = 'Node 24 download (curl ' + code + ')'
  // No fallback after certificate, protocol or local file errors.
  if (!transportFailure(code)) {
    throw Error('Download stopped.')
  }
  console.log('Trying the official release via Windows PowerShell.')
  const url = 'https://nodejs.org/download/release/' + runtimeVersion + '/' + file
  const ps = run(join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), [
    '-NoLogo', '-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference = 'Stop'\n$ProgressPreference = 'SilentlyContinue'\n" +
    "Invoke-WebRequest -UseBasicParsing -TimeoutSec 180 -MaximumRedirection 0 -Uri '" + url +
    "' -OutFile 'alternate.zip'",
  ], opts)
  stage = 'Node 24 download (curl ' + code + ', PowerShell ' + (ps.status ?? ps.error?.code ?? 'unavailable') + ')'
  requireSafe(ps.status === 0)
  return 'alternate.zip'
}

function temporaryNode() {
  stage = 'temporary Node directory'
  const dir = mkdtempSync(join(tmpdir(), 'cos-'))
  try {
    stage = 'Windows runtime architecture'
    requireSafe(Object.hasOwn(archives, process.arch))
    const name = 'node-' + runtimeVersion + '-win-' + process.arch
    stage = 'official Node 24 download'
    console.log('Using a temporary Node 24 with bundled npm. System Node stays unchanged.')
    const system32 = join(process.env.SystemRoot, 'System32')
    const zip = verifiedArchive(dir, toolCache(), name + '.zip', archives[process.arch],
      () => downloadRuntime(dir, process.arch, system32), () => { stage = 'Node 24 archive integrity' })
    console.log('Node 24 SHA-256 verified. Extracting.')
    stage = 'Node 24 extraction'
    shell(join(system32, 'tar.exe'), ['-xf', zip], dir)
    const bin = join(dir, name)
    const node = join(bin, 'node.exe')
    requireSafe(shell(node, ['--version'], dir).trim() === runtimeVersion)
    requireSafe(existsSync(join(bin, 'node_modules/npm/bin/npm-cli.js')))
    stage = 'Node 24 startup'
    const child = spawnSync(node, ['--use-system-ca', '--use-env-proxy', ...process.argv.slice(1)], {
      stdio: 'inherit', env: { ...process.env, PATH: bin + delimiter + process.env.PATH },
    })
    requireSafe(!child.error && child.status !== null)
    process.exitCode = child.status
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}

// The Windows CI job exercises the pinned tools without signing in. Only that
// mode accepts the reviewed UI tree. The original rollout stays locked.
export function approvedToolsUI(mode, tree) {
  return mode === '--check-tools' && tree === '9a301e157801c1a25c7d4378d01767065e6bb0cd'
}

function checkout(mode) {
  stage = 'Node 24 runtime'
  requireSafe(process.versions.node.startsWith('24.'))
  const git = (...args) => shell('git', args, process.cwd()).trim()
  stage = 'Git working tree access'
  const changes = git('status', '--porcelain', '--untracked-files=all')
  stage = 'uncommitted or untracked files'
  requireSafe(!changes)
  stage = 'approved commit missing from local history'
  git('cat-file', '-e', approved + '^{commit}')
  stage = 'approved application comparison'
  if (!approvedToolsUI(mode, git('rev-parse', 'HEAD:src'))) {
    git('diff', '--exit-code', approved, 'HEAD', '--', 'src')
  }
  git('diff', '--exit-code', approved, 'HEAD', '--', 'public', 'schemas', 'supabase', 'index.html',
    'vite.config.ts', 'package.json', 'package-lock.json', 'scripts/pages.mjs',
    'scripts/preflight.sql', 'scripts/baseline-backup.mjs')
  stage = 'migration names, order or contents'
  const schema = reviewedSchema()
  stage = 'temporary release directory'
  return { schema, dir: mkdtempSync(join(tmpdir(), 'careeros-rollout-')) }
}

// Never fall back to an older file if a fresh snapshot was requested.
export async function selectBaseline(folder, create) {
  const files = () => existsSync(folder)
    ? readdirSync(folder).filter(n => /^baseline-\d+\.careeros\.enc$/.test(n)).sort()
    : []
  const before = files()
  if (!create) {
    requireSafe(before.length)
    return before.at(-1)
  }
  await create()
  const after = files()
  requireSafe(after.length === before.length + 1 && before.every((n, i) => after[i] === n))
  return after.at(-1)
}

// Report only fixed labels. Never print decryption errors, query output or digests.
function setStage(label) { stage = label }

export function baselineDigest(bytes, password, schema, report = setStage) {
  report('backup unlock or integrity (check the saved baseline passphrase and encrypted file)')
  const archive = openSnapshot(bytes, password)
  report('backup schema mismatch')
  requireSafe(JSON.stringify(archive.schema) === JSON.stringify(schema))
  return archive.rows[0].digest
}

export function compareSource(query, expected, phase, report = setStage) {
  report(phase + ' live fingerprint query')
  const digest = query(fingerprint())?.digest
  report(phase + ' live fingerprint format')
  requireSafe(typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest))
  report(phase + ' live data mismatch (preserve the backup)')
  requireSafe(digest === expected)
}

export function pagesOrigin(input) {
  requireSafe(typeof input === 'string' && /^https:\/\/career-os-[a-f0-9]{10}(-[a-z0-9]+)?\.pages\.dev\/?$/.test(input))
  return new URL(input).origin
}

function checkAccess(config, phase) {
  return checkHosted(config, fetch, label => { stage = phase + ' ' + label })
}

async function checkPublished(site, folder, config) {
  stage = 'hosted bytes and security headers'
  await verifySite(site, folder, config.VITE_SUPABASE_URL)
  await checkAccess(config, 'post-publication')
  console.log('Hosting verified. Use this exact HTTPS origin for Auth Site URL and allowed redirects.')
  console.log('https://supabase.com/dashboard/project/' + new URL(config.VITE_SUPABASE_URL).hostname.split('.')[0] + '/auth/url-configuration')
}

// Both reviewed files begin with SQL comments. A positional argument starting
// with "--" is parsed as a CLI option, so always use an absolute file path.
export function verifyDatabase(cli, phase) {
  requireSafe(phase === 'preflight' || phase === 'postflight')
  const file = resolve('scripts', phase + '.sql')
  const rows = JSON.parse(cli('db', 'query', '--linked', '--agent=no', '--file', file, '-o', 'json').stdout)
  requireSafe(Array.isArray(rows) && rows.length === 1)
  if (phase === 'preflight') requireSafe(rows[0]?.result === 'careeros_baseline_ok')
  else requireSafe(rows[0]?.verified === true)
}

async function release(mode) {
  if (mode !== '--check-checkout') requireSafe(process.platform === 'win32')
  if (process.platform === 'win32') {
    console.log('Detected Node ' + process.versions.node + ' on Windows ' + process.arch + '.')
    if (!runtimeReady(process.versions.node, existsSync(join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')))) {
      return temporaryNode()
    }
  }
  const { schema, dir } = checkout(mode)
  try {
    console.log('Node, Git, approved application and migration hashes verified.')
    if (mode === '--check-checkout') return
    if (mode === '--check-pages') {
      stage = 'published URL and local configuration'
      const site = pagesOrigin(process.argv[3])
      const ref = read('dist/_headers').match(/https:\/\/([a-z0-9]{20})\.supabase\.co/)?.[1]
      requireSafe(ref)
      const config = preparedConfig('dist', ref)
      Object.assign(process.env, config)
      const folder = join(dir, 'site')
      stage = 'local verification build'
      await buildPages(folder)
      await checkPublished(site, folder, config)
      return
    }
    stage = 'Supabase CLI discovery'
    const binary = await executable(dir, value => { stage = value })
    stage = 'Supabase CLI version check'
    const cli = (...args) => runCli(binary, dir, args)
    requireSafe(cli('--version').stdout.trim() === '2.84.2')
    console.log('Supabase CLI 2.84.2 verified.')
    const checkOnly = mode === '--check-backup'
    const fresh = mode === '--deploy-v01-fresh-backup'
    let tools
    if (!checkOnly) {
      tools = installWrangler(mkdtempSync(join(dir, 'pages-')))
      console.log('Wrangler 4.173.1 verified.')
      if (!fresh && mode !== '--deploy-v01') return
    }
    stage = 'Supabase project listing'
    const list = () => cli('projects', 'list', '--agent=no', '-o', 'json').stdout
    let raw
    try { raw = list() } catch {
      stage = 'Supabase CLI login'
      runCli(binary, dir, ['login'], true)
      stage = 'Supabase project listing after login'
      raw = list()
    }
    stage = 'Supabase project list format'
    const projects = JSON.parse(raw)
    stage = 'unique career-os project selection'
    const ref = selectProject(projects)
    console.log('Existing career-os project selected.')
    stage = 'prepared dist origin and publishable key'
    const config = preparedConfig('dist', ref)
    await checkAccess(config, 'preflight')
    console.log('Prepared project, Auth and API restrictions verified.')
    Object.assign(process.env, config)
    const folder = join(dir, 'site')
    if (!checkOnly) {
      stage = 'static release build'
      await buildPages(folder)
    }
    stage = 'Supabase link'
    cli('init')
    const files = join(dir, 'supabase/migrations')
    cpSync('supabase/migrations', files, { recursive: true })
    runCli(binary, dir, ['link', '--project-ref', ref], true)
    const checkTarget = () => {
      requireSafe(read(join(dir, 'supabase/.temp/project-ref')).trim() === ref)
      reviewedSchema(files)
    }
    checkTarget()
    const query = sql => {
      const x = JSON.parse(cli('db', 'query', '--linked', '--agent=no', '-o', 'json', sql).stdout)
      requireSafe(Array.isArray(x) && x.length === 1)
      return x[0]
    }
    const checkPlanAndTarget = when => {
      stage = when + ' project and migration hashes'
      checkTarget()
      stage = when + ' database baseline check'
      verifyDatabase(cli, 'preflight')
      stage = when + ' migration dry run'
      const plan = cli('db', 'push', '--linked', '--dry-run')
      stage = when + ' migration plan comparison'
      checkPlan(plan.stdout + '\n' + plan.stderr)
    }
    const root = join(process.env.LOCALAPPDATA, 'CareerOS')
    const backups = join(root, 'Backups')
    stage = 'baseline archive selection'
    const latest = await selectBaseline(backups, fresh ? async () => {
      checkPlanAndTarget('pre-backup')
      console.log('Baseline and seven-file dry run verified. No migrations applied.')
      stage = 'new encrypted baseline snapshot and readback'
      await backup(sql => cli('db', 'query', '--linked', '--agent=no', '-o', 'json', sql).stdout, schema)
    } : undefined)
    stage = 'baseline file read'
    const bytes = readFileSync(join(backups, latest))
    stage = 'hidden baseline passphrase input'
    const password = await hiddenPrompt(fresh
      ? 'Unlock the NEW backup with the passphrase you just saved'
      : 'Saved backup passphrase for ' + latest + ' (not escrow)')
    const digest = baselineDigest(bytes, password, schema)
    console.log('Backup unlocked. Integrity and reviewed schema verified.')
    if (checkOnly) {
      stage = 'read-only database baseline check'
      verifyDatabase(cli, 'preflight')
    }
    compareSource(query, digest, 'initial')
    console.log('Backup matches live data.')
    if (checkOnly) {
      console.log('Backup check complete. No migrations applied or site published.')
      return
    }
    stage = 'independent signing key protection'
    const escrow = join(root, 'KeyEscrow')
    mkdirSync(escrow, { recursive: true })
    const keyPassword = await hiddenPrompt('New random escrow passphrase, saved separately, at least 20 characters')
    requireSafe(keyPassword !== password && keyPassword.length >= 20 && !/^(sb_|sbp_|eyJ)/.test(keyPassword))
    requireSafe(keyPassword === await hiddenPrompt('Re-enter new escrow passphrase'))
    const trial = randomBytes(32).toString('hex')
    const probe = join(escrow, 'check-' + randomBytes(8).toString('hex') + '.tmp')
    writeFileSync(probe, encryptKey(trial, keyPassword), { flag: 'wx', mode: 0o600, flush: true })
    requireSafe(decryptKey(readFileSync(probe), keyPassword) === trial)
    rmSync(probe)
    const publish = cloudflare(tools)
    checkPlanAndTarget('final')
    compareSource(query, digest, 'final')
    await checkAccess(config, 'final')
    stage = 'final linked project and migration hashes'
    checkTarget()
    console.log('Backup matches. Applying the seven reviewed migrations.')
    stage = 'database deployment (inspect history before any retry)'
    cli('db', 'push', '--linked', '--yes')
    stage = 'postflight (do not rerun the migration command)'
    verifyDatabase(cli, 'postflight')
    compareSource(query, digest, 'postflight (do not rerun deployment)')
    console.log('All 11 versions, RLS, RPC grants, owner and historical data verified.')
    stage = 'signing key escrow'
    const secret = query("select encode(secret,'hex') as material from careeros_private.backup_keys where purpose='sign'").material
    const location = join(escrow, 'signing-' + Date.now() + '.careeros.enc')
    writeFileSync(location, encryptKey(secret, keyPassword), { flag: 'wx', mode: 0o600, flush: true })
    requireSafe(decryptKey(readFileSync(location), keyPassword) === secret)
    console.log('Encrypted signing key verified in CareerOS/KeyEscrow.')
    stage = 'Pages Direct Upload'
    const site = publish(folder)
    console.log('Published site ' + site)
    await wait(5000)
    await checkPublished(site, folder, config)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const allowed = ['--deploy-v01', '--deploy-v01-fresh-backup', '--check-checkout', '--check-tools', '--check-backup']
  const pagesCheck = process.argv.length === 4 && process.argv[2] === '--check-pages'
  if (!pagesCheck && (process.argv.length !== 3 || !allowed.includes(process.argv[2]))) {
    console.error('No release requested.')
    process.exitCode = 1
  } else {
    try { await release(process.argv[2]) } catch {
      console.error('Stopped at ' + stage + '. Do not retry until reviewed. Share only this stage.')
      process.exitCode = 1
    }
  }
}
