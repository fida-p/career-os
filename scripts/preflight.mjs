// Read-only preflight. No migration apply, account creation, owner password or deploy.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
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

// Only retry a read-only GET that failed before receiving a response.
// Never retry an HTTP denial, TLS validation failure, redirect or failed policy check.
const transient = new Set(['EAI_AGAIN', 'ETIMEDOUT', 'ECONNRESET', 'ENETUNREACH',
  'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_SOCKET'])

export async function checkHosted(env, get = fetch, report = () => {}) {
  const { origin, key } = publicConfig(env)
  const read = async (label, path, extra = {}) => {
    for (let attempt = 0; ; attempt++) {
      report(label + ' connection')
      let response
      try {
        response = await get(origin + path, {
          headers: { apikey: key, ...extra }, redirect: 'error', signal: AbortSignal.timeout(30000),
        })
      } catch (error) {
        const code = error?.name === 'TimeoutError' ? 'ETIMEDOUT' : error?.cause?.code
        const retryable = transient.has(code)
        report(label + (retryable ? ' (' + code + ')' : ' connection or TLS'))
        if (!retryable || attempt !== 0) throw Error('Hosted connection failed. Check the network and TLS.')
        console.log('Connection interrupted. Retrying one read-only ' + label + ' request.')
        await wait(1000)
        continue
      }
      report(label + ' (HTTP ' + response.status + ')')
      return response
    }
  }
  const auth = await read('Auth settings', '/auth/v1/settings')
  if (!auth.ok) throw Error('Check the publishable key and Auth endpoint.')
  const settings = await auth.json()
  report('closed signup and email-only login policy')
  if (settings.disable_signup !== true || settings.external?.anonymous_users !== false ||
      settings.external?.email !== true || settings.saml_enabled === true ||
      settings.passkeys_enabled === true || Object.entries(settings.external).some(
        ([provider, active]) => provider !== 'email' && active === true,
      )) throw Error('Verify closed signup, disabled anonymous login and email-only sign-in.')
  const profiles = '/rest/v1/profiles?select=user_id&limit=0'
  const anon = await read('anonymous profile denial', profiles)
  if (![401, 403].includes(anon.status) || (await anon.json()).code !== '42501') {
    throw Error('Expected anonymous profile access to be denied by PostgreSQL.')
  }
  const privateSchema = await read('private schema exclusion', profiles, { 'Accept-Profile': 'careeros_private' })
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

// Cache only public archives. Extract from a private copy, never from the cache.
export function toolCache() {
  return join(process.env.LOCALAPPDATA, 'CareerOS', 'ToolCache')
}

export function verifiedArchive(dir, cache, name, digest, download, checking) {
  const path = join(cache, name)
  const hit = existsSync(path)
  const file = hit ? 'cached.archive' : download()
  checking()
  const bytes = readFileSync(hit ? path : join(dir, file))
  if (createHash('sha256').update(bytes).digest('hex') !== digest) {
    throw Error('Archive digest mismatch.')
  }
  if (hit) {
    writeFileSync(join(dir, file), bytes, { flag: 'wx' })
    console.log('Reusing verified ' + name)
  } else {
    mkdirSync(cache, { recursive: true })
    writeFileSync(path, bytes, { flag: 'wx', flush: true })
  }
  return file
}

// Windows PowerShell uses the system proxy. Follow only the single HTTPS
// redirect to the official GitHub asset host, without printing signed URLs.
function downloadCLI(dir, system32, url, report, run) {
  report('Supabase CLI download')
  const code = curlArchive(dir, system32, url, 'cli.tar.gz', run)
  if (code === 0) return 'cli.tar.gz'
  report('Supabase CLI download (curl ' + code + ')')
  if (!transportFailure(code)) throw Error('CLI download stopped.')
  console.log('Trying the official Supabase CLI via Windows PowerShell. Allow up to 8 minutes.')
  const command = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Net.Http
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.AllowAutoRedirect = $false
    $client = [System.Net.Http.HttpClient]::new($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(480)
    $client.DefaultRequestHeaders.UserAgent.ParseAdd('CareerOS/0.1')
    $response = $client.GetAsync('${url}').GetAwaiter().GetResult()
    if ([int]$response.StatusCode -in 301,302,303,307,308) {
      $next = $response.Headers.Location
      if ($next.Scheme -ne 'https' -or $next.Host -ne 'release-assets.githubusercontent.com') { exit 2 }
      $response = $client.GetAsync($next).GetAwaiter().GetResult()
    }
    if ([int]$response.StatusCode -ne 200) { exit 3 }
    $bytes = $response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
    [IO.File]::WriteAllBytes((Join-Path $PWD 'alternate.tar.gz'), $bytes)
  `
  const ps = run(join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command],
    { cwd: dir, stdio: 'pipe', windowsHide: true, timeout: 500000 })
  if (ps.status !== 0) {
    report('Supabase CLI download (curl ' + code + ', PowerShell ' + (ps.status ?? ps.error?.code ?? 'unavailable') + ')')
    throw Error('CLI download stopped.')
  }
  return 'alternate.tar.gz'
}

// Official release checksums from github.com/supabase/cli/releases/tag/v2.84.2.
export async function installWindowsCLI(dir, arch, system32, report, run = spawnSync, cache = toolCache()) {
  const platform = {
    x64: ['amd64', '617b37d756d3a6457ac63f60372ce85a816112350f97ebda711fddb4002b346c'],
    arm64: ['arm64', '4e74271ce888f354e5a96ee92b96d5c9b7af7479c337ed8b5d58389bc503fbb2'],
  }[arch]
  if (!Array.isArray(platform)) throw Error('Unsupported Windows architecture.')
  const toolDir = mkdtempSync(join(dir, 'tools-'))
  const url = 'https://github.com/supabase/cli/releases/download/v2.84.2/supabase_windows_' +
    platform[0] + '.tar.gz'
  const file = verifiedArchive(toolDir, cache, 'supabase-2.84.2-' + arch + '.tar.gz', platform[1],
    () => downloadCLI(toolDir, system32, url, report, run), () => report('Supabase CLI archive integrity'))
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
  console.log('Preparing verified Supabase CLI 2.84.2.')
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
