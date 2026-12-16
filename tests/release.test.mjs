import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildPages, publicConfig, scopeHeaders } from '../scripts/pages.mjs'
import { checkHosted, checkPlan, selectProject } from '../scripts/preflight.mjs'

const id = 'abcdefghijklmnopqrst'
const origin = 'https://' + id + '.supabase.co'
const env = { VITE_SUPABASE_URL: origin, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_local' }
const read = path => readFileSync(path, 'utf8')
const migrations = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()

test('Pages refuses missing configuration, private keys and ambiguous origins', () => {
  assert.throws(() => publicConfig({}))
  for (const key of ['sb_secret_' + 'invalid', 'legacy.jwt.key', '']) {
    assert.throws(() => publicConfig({ ...env, VITE_SUPABASE_PUBLISHABLE_KEY: key }))
  }
  for (const url of [origin + '/api', origin + '.invalid', origin.replace('https', 'http')]) {
    assert.throws(() => publicConfig({ ...env, VITE_SUPABASE_URL: url }))
  }
  assert.throws(() => scopeHeaders('/*', origin))
})

test('Pages emits a configured static build with a single scoped connection policy', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'careeros-pages-'))
  const previous = { ...process.env }
  try {
    Object.assign(process.env, env)
    await buildPages(dir)
    const headers = read(join(dir, '_headers'))
    assert.ok(headers.includes("connect-src 'self' " + origin))
    assert.ok(!headers.includes('*.supabase.co'))
    assert.match(headers, /X-Frame-Options: DENY/)
    assert.match(headers, /Referrer-Policy: no-referrer/)
    assert.deepEqual(readdirSync(dir).sort(), ['_headers', 'assets', 'index.html'])
  } finally {
    for (const k of Object.keys(env)) {
      if (previous[k] === undefined) delete process.env[k]
      else process.env[k] = previous[k]
    }
    rmSync(dir, { recursive: true, force: true })
  }
})

test('preflight requires one project and exactly the seven reviewed migrations in order', () => {
  const project = { id, name: 'career-os' }
  assert.equal(selectProject([project]), id)
  for (const list of [[], [project, project], [{ ...project, id: 'bad' }]]) {
    assert.throws(() => selectProject(list))
  }
  const pending = migrations.slice(4)
  checkPlan(pending.join('\r\n • '))
  for (const plan of [pending.slice(1), pending.toReversed(), migrations, [...pending, '123_extra.sql']]) {
    assert.throws(() => checkPlan(plan.join('\n')))
  }
})

const closed = { disable_signup: true, external: { email: true, anonymous_users: false } }
function responses(settings = closed, anon = 401, privateStatus = 406) {
  return async (url, options) => {
    assert.equal(options.method ?? 'GET', 'GET')
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers.apikey, env.VITE_SUPABASE_PUBLISHABLE_KEY)
    assert.equal(options.headers.Authorization, undefined)
    if (url === origin + '/auth/v1/settings') return Response.json(settings)
    assert.equal(url, origin + '/rest/v1/profiles?select=user_id&limit=0')
    if (options.headers['Accept-Profile'] === 'careeros_private') {
      return Response.json({ code: 'PGRST106' }, { status: privateStatus })
    }
    return Response.json({ code: '42501' }, { status: anon })
  }
}

test('hosted checks fail closed on signup, anonymous login or unexpected Data API access', async () => {
  await checkHosted(env, responses())
  for (const settings of [{}, { ...closed, saml_enabled: true }, { ...closed, passkeys_enabled: true }, { ...closed, disable_signup: false },
    { ...closed, external: { email: true, anonymous_users: true } }]) {
    await assert.rejects(checkHosted(env, responses(settings)), /signup/)
  }
  await assert.rejects(checkHosted(env, responses(closed, 200)), /anonymous profile/)
  await assert.rejects(checkHosted(env, responses(closed, 401, 200)), /private/)
})

// Use a disposable Debian/Ubuntu cluster only. Pass no database or account environment.
test('SQL preflight accepts the four-file baseline and detects drift', {
  skip: !existsSync('/usr/bin/pg_virtualenv') && 'requires pg_virtualenv',
}, () => {
  const query = read('scripts/preflight.sql')
  const input = [
    "create database careeros_test template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C';",
    '\\connect careeros_test',
    'create role anon; create role authenticated; create role service_role bypassrls;',
    'create schema extensions; create schema auth; create table auth.users(id uuid primary key);',
    'create function auth.uid() returns uuid language sql as $$ select null::uuid $$;',
    'create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text);',
    ...migrations.slice(0, 4).map(f => read(join('supabase/migrations', f))),
    query,
    ...migrations.slice(0, 4).map(f =>
      "insert into supabase_migrations.schema_migrations values ('" + f.slice(0, 14) + "');"),
    query,
    'insert into auth.users values (gen_random_uuid());',
    'insert into careeros_private.owner_registry(user_id) select id from auth.users;',
    query,
    'grant select on public.profiles to anon;',
    query,
  ].join('\n')
  const output = execFileSync('/usr/bin/pg_virtualenv', ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    input, encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: process.env.HOME, LC_ALL: 'C.UTF-8' },
  })
  assert.deepEqual(output.split('\n').filter(s => /^(check_|careeros_)/.test(s)), [
    'check_history', 'check_owner', 'careeros_baseline_ok', 'check_tables_and_grants',
  ])
})
