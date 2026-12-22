import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { approvedToolsUI, downloadRuntime, pagesOrigin, preparedConfig, runtimeReady, selectBaseline, verifyDatabase, verifyRuntime, verifySite } from '../scripts/ship.mjs'
import { buildPages, publicConfig, scopeHeaders } from '../scripts/pages.mjs'
import { checkHosted, checkPlan, installWindowsCLI, selectProject, verifiedArchive } from '../scripts/preflight.mjs'

const id = 'abcdefghijklmnopqrst'
const origin = 'https://' + id + '.supabase.co'
const env = { VITE_SUPABASE_URL: origin, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_local' }
const read = path => readFileSync(path, 'utf8')
const migrations = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()
const legacyMigrations = migrations.filter(f => f.slice(0,14)<='20261215000800')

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
    assert.deepEqual(preparedConfig(dir, id), env)
    assert.throws(() => preparedConfig(dir, 'anotherproject'))
    const site = 'https://site.invalid'
    const serve = async url => new Response(readFileSync(join(dir, url.slice(site.length + 1) || 'index.html')), {
      headers: { 'Content-Security-Policy': "connect-src 'self' " + origin, 'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer' },
    })
    await verifySite(site, dir, origin, serve)
    await assert.rejects(verifySite(site, dir, origin, async () => new Response('wrong site')))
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
  const pending = legacyMigrations.slice(4)
  checkPlan(pending.join('\r\n • '))
  for (const plan of [pending.slice(1), pending.toReversed(), migrations, migrations.slice(4), [...pending, '123_extra.sql']]) {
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

test('release needs Node 24 with npm and rejects unverified runtime archives', () => {
  assert.equal(runtimeReady('24.22.3', true), true)
  assert.equal(runtimeReady('24.22.3', false), false)
  for (const version of ['22.16.0', '25.1.0', '26.0.0']) assert.equal(runtimeReady(version, true), false)
  for (const arch of ['arm64', 'x64', 'other']) {
    assert.throws(() => verifyRuntime(Buffer.from('invalid zip'), arch), /gate failed/)
  }
})

test('the refreshed UI can check Windows tools but cannot repeat the original rollout', () => {
  const tree = '9a301e157801c1a25c7d4378d01767065e6bb0cd'
  assert.equal(approvedToolsUI('--check-tools', tree), true)
  assert.equal(approvedToolsUI('--check-tools', 'unreviewed'), false)
  for (const mode of ['--deploy-v01', '--deploy-v01-fresh-backup', '--check-backup', '--check-pages', '--check-checkout']) {
    assert.equal(approvedToolsUI(mode, tree), false)
  }
})

test('checkout diagnostics stop locally and never print paths or start a deployment', {
  skip: process.platform !== 'linux' || !process.versions.node.startsWith('24.'),
}, () => {
  const cwd = mkdtempSync(join(tmpdir(), 'careeros-checkout-'))
  const check = expected => {
    const r = spawnSync(process.execPath, [join(process.cwd(), 'scripts/ship.mjs'), '--check-checkout'],
      { cwd, encoding: 'utf8' })
    assert.equal(r.status, 1)
    assert.ok(r.stderr.includes('Stopped at ' + expected + '.'))
    assert.ok(!r.stderr.includes(cwd) && !r.stderr.includes('private-file'))
    assert.equal(r.stdout, '')
  }
  try {
    execFileSync('git', ['init', '--quiet'], { cwd })
    check('approved commit missing from local history')
    writeFileSync(join(cwd, 'private-file'), 'synthetic')
    check('uncommitted or untracked files')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('Windows download uses fixed HTTPS endpoints and separate files for transport fallback', () => {
  const calls = []
  const simulate = (...statuses) => (file, args, opts) => {
    calls.push({ file, args, opts })
    return { status: statuses.shift() }
  }
  const run = (...statuses) => downloadRuntime('temp', 'x64', 'sys', simulate(...statuses))
  assert.equal(run(0), 'node.zip')
  assert.equal(calls.length, 1)
  assert.ok(calls[0].args.includes('--proto-redir'))
  assert.equal(calls[0].args.at(-1), 'https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip')
  assert.equal(run(28, 0), 'alternate.zip')
  assert.equal(calls.length, 3)
  assert.match(calls[2].args.at(-1), /nodejs[.]org\/download\/release\/v24[.]22[.]3/)
  assert.equal(calls[2].opts.cwd, 'temp')
  assert.throws(() => run(6, 1))
  for (const code of [23, 35, 60]) {
    const n = calls.length
    assert.throws(() => run(code, 0))
    assert.equal(calls.length, n + 1)
  }
  assert.throws(() => downloadRuntime('temp', '../other', 'sys', simulate(0)))
})

test('Windows CLI download stops on TLS errors or corrupt archives before extraction', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'careeros-cli-'))
  const stages = []
  const report = value => stages.push(value)
  const cache = join(dir, 'cache')
  try {
    await assert.rejects(installWindowsCLI(dir, 'unknown', 'sys', report, assert.fail, cache), /architecture/)
    for (const code of [23, 35, 60, 0]) {
      const run = (file, args, opts) => {
        assert.equal(file, join('sys', 'curl.exe'))
        assert.equal(args[0], '-q')
        assert.equal(args[args.indexOf('--proto-redir') + 1], '=https')
        assert.equal(args.at(-1), 'https://github.com/supabase/cli/releases/download/v2.84.2/supabase_windows_amd64.tar.gz')
        if (code === 0) writeFileSync(join(opts.cwd, 'cli.tar.gz'), 'invalid')
        return { status: code }
      }
      await assert.rejects(installWindowsCLI(dir, 'x64', 'sys', report, run, cache),
        code === 0 ? /digest mismatch/ : /download stopped/)
      assert.equal(stages.at(-1), code === 0 ? 'Supabase CLI archive integrity' : 'Supabase CLI download (curl ' + code + ')')
    }
    assert.ok(!stages.includes('Supabase CLI extraction'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Windows CLI network fallback isolates partial downloads and still enforces the pinned digest', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'careeros-cli-'))
  let folder
  const run = (file, args, opts) => {
    if (file.endsWith('powershell.exe')) {
      assert.equal(opts.cwd, folder)
      assert.ok(args.at(-1).includes('https://github.com/supabase/cli/releases/download/v2.84.2/supabase_windows_arm64.tar.gz'))
      assert.ok(args.at(-1).includes('AllowAutoRedirect = $false'))
      writeFileSync(join(folder, 'alternate.tar.gz'), 'corrupt')
      return { status: 0 }
    }
    assert.equal(file, join('sys', 'curl.exe'))
    folder = opts.cwd
    writeFileSync(join(folder, 'cli.tar.gz'), 'partial')
    return { status: 28 }
  }
  try {
    await assert.rejects(installWindowsCLI(dir, 'arm64', 'sys', () => {}, run, join(dir, 'cache')), /digest mismatch/)
    assert.equal(read(join(folder, 'cli.tar.gz')), 'partial')
    assert.equal(read(join(folder, 'alternate.tar.gz')), 'corrupt')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('fresh release requires exactly one new snapshot and preserves the old one', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'careeros-archives-'))
  const write = n => writeFileSync(join(folder, 'baseline-' + n + '.careeros.enc'), 'fixture' + n, { flag: 'wx' })
  try {
    await assert.rejects(selectBaseline(folder))
    write(10)
    writeFileSync(join(folder, 'unrelated.txt'), 'ignored')
    assert.equal(await selectBaseline(folder), 'baseline-10.careeros.enc')
    await assert.rejects(selectBaseline(folder, () => { throw Error('preflight failed') }), /preflight failed/)
    await assert.rejects(selectBaseline(folder, () => {}))
    assert.equal(await selectBaseline(folder, () => write(12)), 'baseline-12.careeros.enc')
    assert.equal(read(join(folder, 'baseline-10.careeros.enc')), 'fixture10')
    await assert.rejects(selectBaseline(folder, () => write(11)))
    await assert.rejects(selectBaseline(folder, () => { write(13); write(14) }))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('read-only Pages verification accepts only a production CareerOS origin', () => {
  const host = 'career-os-12345abcde.pages.dev'
  assert.equal(pagesOrigin('https://' + host + '/'), 'https://' + host)
  for (const invalid of ['http://' + host, 'https://preview.' + host, 'https://' + host + '.invalid',
    'https://other.pages.dev', 'https://' + host + '/path', 'https://user@' + host, undefined]) {
    assert.throws(() => pagesOrigin(invalid))
  }
})

test('deployment and verification options cannot be combined or passed a passphrase', () => {
  for (const args of [['--check-pages'], ['--deploy-v01-fresh-backup', '--check-tools'],
    ['--deploy-v01', 'synthetic-value'], ['--check-pages', 'site', '--deploy-v01']]) {
    const result = spawnSync(process.execPath, ['scripts/ship.mjs', ...args], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.equal(result.stderr.trim(), 'No release requested.')
    assert.equal(result.stdout, '')
  }
})

test('tool cache is verified on every use and never extracts a stale or corrupt archive', () => {
  const root = mkdtempSync(join(tmpdir(), 'careeros-cache-'))
  const cache = join(root, 'cache')
  const name = 'synthetic.zip'
  const get = download => verifiedArchive(root, cache, name,
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', download, () => {})
  try {
    writeFileSync(join(root, 'download.zip'), 'abc')
    assert.equal(get(() => 'download.zip'), 'download.zip')
    assert.equal(read(join(cache, name)), 'abc')
    const file = get(assert.fail)
    assert.equal(read(join(root, file)), 'abc')
    writeFileSync(join(cache, name), 'damaged')
    assert.throws(() => get(assert.fail), /digest mismatch/)
    assert.equal(read(join(root, file)), 'abc')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('preflight and postflight use linked SQL files and fail closed on unexpected results', () => {
  for (const phase of ['preflight', 'postflight']) {
    const file = resolve('scripts', phase + '.sql')
    assert.ok(read(file).startsWith('--'))
    const run = stdout => verifyDatabase((...args) => {
      assert.deepEqual(args, ['db', 'query', '--linked', '--agent=no', '--file', file, '-o', 'json'])
      return { stdout }
    }, phase)
    const ok = phase === 'preflight' ? { result: 'careeros_baseline_ok' } : { verified: true }
    run(JSON.stringify([ok]))
    for (const value of [[], ok, [null], [ok, ok], [{ result: 'check_history' }],
      [{ verified: false }], [{ verified: 'true' }]]) {
      assert.throws(() => run(JSON.stringify(value)), /gate failed/)
    }
    assert.throws(() => run('invalid JSON'), SyntaxError)
  }
  assert.throws(() => verifyDatabase(assert.fail, '../unapproved'), /gate failed/)
})

test('hosted checks retry one interrupted GET with a fresh timeout and unchanged restrictions', async () => {
  const ok = responses()
  const signals = []
  const stages = []
  await checkHosted(env, async (url, options) => {
    assert.equal(options.redirect, 'error')
    assert.equal(options.method ?? 'GET', 'GET')
    signals.push(options.signal)
    if (signals.length === 1) throw new DOMException('synthetic', 'TimeoutError')
    return ok(url, options)
  }, label => stages.push(label))
  assert.equal(signals.length, 4)
  assert.notEqual(signals[0], signals[1])
  assert.ok(stages.includes('Auth settings (ETIMEDOUT)'))
  assert.equal(stages.at(-1), 'private schema exclusion (HTTP 406)')
})

test('connection retries are bounded and do not print a private error or run on TLS failures', async () => {
  for (const [code, attempts] of [['UND_ERR_CONNECT_TIMEOUT', 2], ['CERT_HAS_EXPIRED', 1], ['unexpected', 1]]) {
    let calls = 0
    const stages = []
    await assert.rejects(checkHosted(env, async () => {
      calls++
      throw new TypeError('private message', { cause: { code } })
    }, label => stages.push(label)), /Hosted connection failed/)
    assert.equal(calls, attempts)
    assert.ok(!stages.join(' ').includes('private message'))
    assert.ok(!stages.join(' ').includes(env.VITE_SUPABASE_PUBLISHABLE_KEY))
  }
})

test('hosted checks identify the rejected step without retrying a response or a policy failure', async () => {
  for (const [get, count, label] of [
    [async () => new Response('', { status: 503 }), 1, 'Auth settings (HTTP 503)'],
    [responses({ ...closed, disable_signup: false }), 1, 'closed signup and email-only login policy'],
    [responses(closed, 200), 2, 'anonymous profile denial (HTTP 200)'],
    [responses(closed, 401, 200), 3, 'private schema exclusion (HTTP 200)'],
  ]) {
    const stages = []
    let calls = 0
    await assert.rejects(checkHosted(env, (...args) => {
      calls++
      return get(...args)
    }, value => stages.push(value)))
    assert.equal(calls, count)
    assert.equal(stages.at(-1), label)
  }
})
