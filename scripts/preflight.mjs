// Read-only preflight. No migration apply, account creation, owner password or deploy.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'
import { buildPages, publicConfig } from './pages.mjs'

const pending = [
  '20261215000350_import_performance.sql',
  '20261215000400_roadmap_lifecycle.sql',
  '20261215000500_planner.sql',
  '20261215000600_learning.sql',
  '20261215000700_courses.sql',
  '20261215000750_today.sql',
  '20261215000800_backup.sql',
]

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
      settings.external?.email !== true || Object.entries(settings.external).some(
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

function cli(cwd, args, interactive = false) {
  const r = spawnSync('supabase', args, {
    cwd, encoding: 'utf8', shell: false, stdio: interactive ? 'inherit' : 'pipe',
  })
  if (r.error || r.status !== 0) {
    throw Error('Supabase CLI failed at ' + args[0] + '. Check CLI installation and account access.')
  }
  return r
}

async function prepare() {
  const dir = mkdtempSync(join(tmpdir(), 'careeros-preflight-'))
  try {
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
