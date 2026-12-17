// Read-only preflight. No migration apply, account creation, owner password or deploy.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'
import { buildPages, publicConfig } from './pages.mjs'
import { backup, hiddenPrompt, pending, reviewedSchema } from './baseline-backup.mjs'

export function checkPlan(output) {
  const files = output.match(/[a-zA-Z0-9_.-]+\.sql/g) ?? []
  if (files.length !== pending.length || files.some((name, i) => name !== pending[i])) {
    throw Error('Unexpected migration plan. Stop for history and schema review.')
  }
}

export function selectProject(projects) {
  if (!Array.isArray(projects)) throw Error('Unable to read the project list.')
  const matches = projects.filter(p => p.name === 'career-os')
  if (matches.length !== 1 || !/^[a-z0-9]{20}$/.test(matches[0].id)) {
    throw Error('Expected one accessible project named career-os. Check the signed-in account.')
  }
  return matches[0].id
}

export async function checkHosted(env, get = fetch) {
  const { origin, key } = publicConfig(env)
  const read = (path, extra = {}) => get(origin + path, {
    headers: { apikey: key, ...extra }, redirect: 'error', signal: AbortSignal.timeout(15000),
  })
  const auth = await read('/auth/v1/settings')
  if (!auth.ok) throw Error('Check the publishable key and Auth endpoint.')
  const settings = await auth.json()
  if (settings.disable_signup !== true || settings.external?.anonymous_users !== false ||
      settings.external?.email !== true || settings.saml_enabled === true ||
      settings.passkeys_enabled === true || Object.entries(settings.external).some(
        ([provider, active]) => provider !== 'email' && active === true,
      )) throw Error('Verify closed signup, disabled anonymous login and email-only sign-in.')
  const profiles = '/rest/v1/profiles?select=user_id&limit=0'
  const anon = await read(profiles)
  if (![401, 403].includes(anon.status) || (await anon.json()).code !== '42501') {
    throw Error('Expected anonymous profile access to be denied by PostgreSQL.')
  }
  const privateSchema = await read(profiles, { 'Accept-Profile': 'careeros_private' })
  if (privateSchema.status !== 406 || (await privateSchema.json()).code !== 'PGRST106') {
    throw Error('Unable to confirm that careeros_private is excluded from the Data API.')
  }
}

// Fixed public archives only. No curl configuration files, plaintext redirects,
// credentials or CLI output. A transport error can use a second download path.
export function curlArchive(dir, system32, url, output, run = spawnSync) {
  const result = run(join(system32, 'curl.exe'), [
    '-q', '--fail', '--silent', '--show-error', '--location', '--proto', '=https',
    '--proto-redir', '=https', '--connect-timeout', '20', '--max-time', '180',
    '--output', output, url,
  ], { cwd: dir, stdio: 'pipe', encoding: 'utf8', windowsHide: true, timeout: 200000 })
  return result.status ?? result.error?.code ?? 'unavailable'
}

export function transportFailure(code) {
  return [5, 6, 7, 18, 22, 28, 52, 55, 56, 92, 'ENOENT', 'ETIMEDOUT'].includes(code)
}

// Official release checksums from github.com/supabase/cli/releases/tag/v2.84.2.
export async function installWindowsCLI(dir, arch, system32, report, run = spawnSync, get = fetch) {
  const platform = {
    x64: ['amd64', '617b37d756d3a6457ac63f60372ce85a816112350f97ebda711fddb4002b346c'],
    arm64: ['arm64', '4e74271ce888f354e5a96ee92b96d5c9b7af7479c337ed8b5d58389bc503fbb2'],
  }[arch]
  if (!Array.isArray(platform)) throw Error('Unsupported Windows architecture.')
  const toolDir = mkdtempSync(join(dir, 'tools-'))
  const url = 'https://github.com/supabase/cli/releases/download/v2.84.2/supabase_windows_' +
    platform[0] + '.tar.gz'
  report('Supabase CLI download')
  let file = 'cli.tar.gz'
  const code = curlArchive(toolDir, system32, url, file, run)
  if (code !== 0) {
    report('Supabase CLI download (curl ' + code + ')')
    if (!transportFailure(code)) throw Error('CLI download stopped.')
    const response = await get(url, { signal: AbortSignal.timeout(180000) })
    if (!response.ok || !response.url.startsWith('https://')) {
      report('Supabase CLI download (curl ' + code + ', HTTP ' + response.status + ')')
      throw Error('Could not download the official Supabase CLI.')
    }
    file = 'alternate.tar.gz'
    writeFileSync(join(toolDir, file), Buffer.from(await response.arrayBuffer()), { flag: 'wx' })
  }
  report('Supabase CLI archive integrity')
  const bytes = readFileSync(join(toolDir, file))
  if (createHash('sha256').update(bytes).digest('hex') !== platform[1]) throw Error('CLI digest mismatch.')
  report('Supabase CLI extraction')
  const tar = join(system32, 'tar.exe')
  const extracted = run(tar, ['-xzf', file, 'supabase.exe'], { cwd: toolDir, windowsHide: true })
  if (extracted.status !== 0) throw Error('Windows tar could not extract Supabase CLI.')
  return join(toolDir, 'supabase.exe')
}

export async function executable(dir, report = () => {}) {
  const installed = spawnSync('supabase', ['--version'], { cwd: dir, encoding: 'utf8' })
  if (installed.status === 0 && installed.stdout.trim() === '2.84.2') return 'supabase'
  if (process.platform !== 'win32') throw Error('Use the reviewed Supabase CLI 2.84.2.')
  console.log('Fetching temporary Supabase CLI 2.84.2 with Windows curl.')
  return installWindowsCLI(dir, process.arch, join(process.env.SystemRoot, 'System32'), report)
}

export function runCli(binary, cwd, args, interactive = false) {
  const r = spawnSync(binary, args, {
    cwd, encoding: 'utf8', shell: false, maxBuffer: 64 * 1024 * 1024,
    stdio: interactive ? 'inherit' : 'pipe',
  })
  if (r.error || r.status !== 0) {
    throw Error('Supabase CLI failed at ' + args[0] + '. Check CLI installation and account access.')
  }
  return r
}

async function prepare() {
  const includeBackup = process.argv.includes('--backup')
  const schema = reviewedSchema()
  const dir = mkdtempSync(join(tmpdir(), 'careeros-preflight-'))
  try {
    const binary = await executable(dir)
    const cli = (cwd, args, interactive) => runCli(binary, cwd, args, interactive)
    if (cli(dir, ['--version']).stdout.trim() !== '2.84.2') throw Error('Use the reviewed Supabase CLI 2.84.2.')
    const list = () => cli(dir, ['projects', 'list', '--agent=no', '-o', 'json']).stdout
    let raw
    try { raw = list() } catch {
      cli(dir, ['login'], true)
      raw = list()
    }
    const ref = selectProject(JSON.parse(raw))
    const origin = 'https://' + ref + '.supabase.co'
    const config = loadEnv('production', process.cwd(), 'VITE_SUPABASE_')
    if (config.VITE_SUPABASE_URL && config.VITE_SUPABASE_URL !== origin) {
      throw Error('Existing public URL differs from career-os. Check the local environment.')
    }
    if (!config.VITE_SUPABASE_PUBLISHABLE_KEY && includeBackup) {
      config.VITE_SUPABASE_PUBLISHABLE_KEY = (await hiddenPrompt('Project public sb_publishable_ key')).trim()
    }
    const env = { VITE_SUPABASE_URL: origin, VITE_SUPABASE_PUBLISHABLE_KEY: config.VITE_SUPABASE_PUBLISHABLE_KEY }
    await checkHosted(env)
    console.log('Auth settings, anonymous denial and private schema exclusion passed.')
    cli(dir, ['init'])
    cpSync('supabase/migrations', join(dir, 'supabase/migrations'), { recursive: true })
    cli(dir, ['link', '--project-ref', ref], true)
    if (readFileSync(join(dir, 'supabase/.temp/project-ref'), 'utf8').trim() !== ref) {
      throw Error('The temporary CLI link does not match career-os.')
    }
    const result = cli(dir, ['db', 'query', '--linked', '--agent=no', '--file',
      resolve('scripts/preflight.sql'), '-o', 'csv']).stdout
    if (!/^"?careeros_baseline_ok"?\s*$/m.test(result)) {
      const reason = result.match(/\bcheck_[a-z_]+\b/)?.[0] ?? 'unexpected result'
      throw Error('Database preflight stopped at ' + reason + '.')
    }
    const dry = cli(dir, ['db', 'push', '--linked', '--dry-run'])
    checkPlan(dry.stdout + '\n' + dry.stderr)
    console.log('Baseline and seven-file dry run verified. No migrations applied.')
    Object.assign(process.env, env)
    await buildPages()
    if (includeBackup) {
      await backup(sql => cli(dir, ['db', 'query', '--linked', '--agent=no', '-o', 'json', sql]).stdout, schema)
    }
    console.log('Prepared dist locally. Verify independent backup and approvals before deployment.')
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { await prepare() } catch (error) {
    // Do not print API bodies, user accounts or CLI output.
    console.error(error instanceof SyntaxError || error instanceof TypeError
      ? 'Unexpected service response. Verify account and connection.' : error.message)
    process.exitCode = 1
  }
}
