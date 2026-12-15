// Optional local integration tests. Requires a Unix host, PostgreSQL + pgTAP
// and PostgREST on PATH. No user-supplied connection strings or API tokens.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { connect, createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

const root = new URL('../', import.meta.url)
const dir = mkdtempSync('/tmp/careeros-')
const env = {
  PATH: process.env.PATH, PGDATA: dir + '/cluster', PGHOST: dir,
  PGUSER: 'postgres', PGDATABASE: 'postgres', PGPORT: '5432',
}
const socketPath = dir + '/postgrest.sock'
const secret = randomBytes(32).toString('hex')
const owner = randomUUID()
const other = randomUUID()
const psql = ['-XqAt', '-v', 'ON_ERROR_STOP=1']
const sql = input => execFileSync('psql', psql, { env, input, encoding: 'utf8' }).trim()

// Minimal local substitute for Supabase roles and request claims.
function prepare() {
  sql(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create role authenticator login noinherit;
    grant anon, authenticated to authenticator;
    -- Exercise explicit revocation even on installations with generous API defaults.
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant all on functions to anon,authenticated,service_role;
    create schema extensions;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    grant usage on schema auth, extensions to authenticated, anon, service_role;
    create function auth.uid() returns uuid stable language sql as $$
      select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid
    $$;
  `)
  for (const folder of ['migrations', 'tests']) {
    const path = new URL('supabase/' + folder + '/', root)
    const files = readdirSync(path).filter(f => f.endsWith('.sql')).sort()
    assert.ok(files.length > 0)
    for (const file of files) {
      const out = sql(readFileSync(new URL(file, path)))
      if (folder === 'tests') {
        const n = Number(out.match(/^1\.\.(\d+)$/m)?.[1])
        assert.ok(n > 0 && !/^not ok/m.test(out) && out.match(/^ok \d+/gm)?.length === n, out)
        console.log(file, n, 'assertions passed')
      }
    }
  }
  const unsafeGrants = sql(`
    select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','careeros_private') and c.relkind='r'
    and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'select,insert,update,delete,truncate')
      or has_table_privilege('authenticated',c.oid,'delete,truncate')
      or has_table_privilege('service_role',c.oid,'select,insert,update,delete,truncate'));
    select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','careeros_private')
    and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('service_role',p.oid,'execute')
      or (p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'],false))
      or (n.nspname='careeros_private' and p.proname not in ('is_owner','valid_timezone')
        and has_function_privilege('authenticated',p.oid,'execute')));
  `)
  assert.equal(unsafeGrants, '')
  console.log('RLS, API grants, private helpers and privileged search paths passed')
  sql(`
    insert into auth.users values ('${owner}', 'owner@example.invalid'), ('${other}', 'other@example.invalid');
    insert into careeros_private.owner_registry(user_id) values ('${owner}');
    insert into public.profiles(user_id) values ('${owner}');
  `)
}

function token(sub, duration = 900) {
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url')
  const head = encode({ alg: 'HS256', typ: 'JWT' })
  const body = encode({ sub, role: 'authenticated', exp: Math.floor(Date.now()/1000) + duration })
  const data = head + '.' + body
  return data + '.' + createHmac('sha256', secret).update(data).digest('base64url')
}

function api(path, jwt, body) {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Type': 'application/json' }
    if (jwt) headers.Authorization = 'Bearer ' + jwt
    const req = request({ socketPath, path, headers, method: body ? 'POST' : 'GET', agent: false }, res => {
      let text = ''
      res.on('data', data => { text += data })
      res.on('error', reject)
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: text && JSON.parse(text) }) }
        catch (e) { reject(e) }
      })
    })
    req.setTimeout(15000, () => req.destroy(new Error('HTTP timeout')))
    req.on('error', reject)
    req.end(body && JSON.stringify(body))
  })
}

async function until(condition) {
  for (let i = 0; i < 100; i++) {
    if (await condition()) return
    await delay(50)
  }
  throw new Error('Timed out waiting for local test services or concurrent database locks')
}

// Hold the owner's row until PostgreSQL confirms both independent requests
// are blocked. Promise.all alone could pass through sequential execution.
async function race(send) {
  const blocker = spawn('psql', psql, { env, stdio: ['pipe', 'pipe', 'inherit'] })
  const exited = once(blocker, 'exit')
  try {
    blocker.stdin.write('begin; select user_id from public.profiles for update;\n')
    const [row] = await once(blocker.stdout, 'data')
    assert.equal(row.toString().trim(), owner)
    const results = Promise.all([send(0), send(1)])
    await until(() => sql("select count(*) from pg_stat_activity where usename='authenticator' and wait_event_type='Lock'") === '2')
    blocker.stdin.end('commit;\n')
    return await results
  } finally {
    if (!blocker.stdin.writableEnded) blocker.stdin.end()
    await exited
  }
}

// Only browser automation needs a TCP address. Bridge to the isolated
// PostgREST socket on an OS-assigned loopback port for the duration of the run.
async function browser(jwt, restoreArchive) {
  const bridge = createServer(client => {
    const server = connect(socketPath)
    client.on('error', () => server.destroy())
    server.on('error', () => client.destroy())
    client.pipe(server).pipe(client)
  })
  bridge.listen(0, '127.0.0.1')
  await once(bridge, 'listening')
  try {
    const { runBrowser } = await import('./browser.mjs')
    await runBrowser({
      url: 'http://127.0.0.1:' + bridge.address().port,
      userId: restoreArchive ? other : owner, owner: jwt, other: token(restoreArchive ? owner : other),
      outDir: dir + '/dist', restoreArchive,
    })
  } finally { bridge.close() }
}

// Reachability spans every ordered pair with descending topic indices.
// With no statistics for these new rows the publication guard could scan
// all edges for each pair. Time the HTTP operation, including publication.
async function largeImport(submit, jwt) {
  const topics = Array.from({ length: 500 }, (_, i) => ({
    key: 'topic' + i, title: 'Entry ' + i,
    prerequisites: Array.from({ length: Math.min(4, i) }, (_, j) => 'topic' + (i - j - 1)),
    objectives: [0, 1].map(j => ({
      key: 'objective' + (2 * i + j), title: 'Criterion ' + j, description: 'Synthetic objective text',
    })),
  }))
  for (let j = 0; j < 10; j++) topics[499].prerequisites.push('topic' + j)
  const modules = Array.from({ length: 5 }, (_, i) => ({
    title: 'Module ' + i, topics: topics.slice(100 * i, 100 * i + 100),
  }))
  const doc = {
    schema_version: 1, request_id: randomUUID(), roadmap: { title: 'Synthetic baseline' },
    stages: [{ title: 'Stage', phases: [{ title: 'Phase', modules }] }],
  }
  const start = performance.now()
  const { status, data } = await submit(doc, jwt)
  const ms = Math.round(performance.now() - start)
  assert.equal(status, 200)
  assert.equal(data.replayed, false)
  assert.match(data.version_id, /^[a-f0-9-]{36}$/)
  for (const [table, count] of [['roadmap_topics', '500'], ['roadmap_objectives', '1000'], ['topic_prerequisites', '2000']]) {
    assert.equal(sql(`select count(*) from public.${table} where version_id='${data.version_id}'`), count)
  }
  console.log('Published 500 topics, 1,000 objectives and 2,000 prerequisites in', ms, 'ms')
}

async function learningRaces(jwt) {
  const versions = sql('select id from public.roadmap_versions order by version_number').split('\n')
  const activate = await race(i => api('/rpc/set_roadmap_status', jwt, {
    p_version: versions[i], p_status: 'active', p_expected: null, p_active: null,
  }))
  assert.equal(activate.filter(r => r.status === 200).length, 1)
  assert.equal(activate.find(r => r.status !== 200).data.code, '40001')
  assert.equal(sql('select status from public.roadmap_enrollments'), 'active')
  assert.equal(sql('select count(*) from public.roadmap_status_events'), '1')
  console.log('Competing activations selected one primary and rejected the stale confirmation')

  sql("update public.profiles set timezone='UTC'")
  const day = sql("select (now() at time zone 'UTC')::date")
  const topic = sql('select id from public.roadmap_topics where position=1 and version_id=(select version_id from public.roadmap_enrollments)')
  const plan = await api('/rpc/save_study_capacity_plan', jwt, {
    p_effective_from: day, p_weekly_capacity_minutes: 60, p_daily_minutes: Array(7).fill(45),
  })
  assert.equal(plan.status, 200)
  const tasks = await race(() => api('/rpc/save_study_task', jwt, {
    p_id: randomUUID(), p_expected_revision: 0, p_title: 'Practice', p_kind: 'practice',
    p_scheduled_date: day, p_estimated_minutes: 30, p_status: 'scheduled', p_roadmap_topic_id: topic,
  }))
  assert.deepEqual(tasks.map(r => r.status).sort(), [200, 400])
  assert.equal(tasks.find(r => r.status === 400).data.message, 'Daily capacity exceeded')
  const session = {
    p_id: randomUUID(), p_task: tasks.find(r => r.status === 200).data,
    p_topic: topic, p_objective: null, p_date: day, p_minutes: 20,
    p_assistance: 'independent', p_source: 'Exercise', p_outcome: 'Solved',
    p_notes: null, p_evidence: null, p_complete: true, p_task_revision: 1,
  }
  const edit = await api('/rpc/save_study_task', jwt, {
    p_id: session.p_task, p_expected_revision: 1, p_title: 'Different exercise', p_kind: 'practice',
    p_scheduled_date: day, p_estimated_minutes: 30, p_status: 'scheduled', p_roadmap_topic_id: topic,
  })
  assert.equal(edit.status, 200)
  const stale = await api('/rpc/log_study_session', jwt, session)
  assert.equal(stale.data.code, '40001')
  assert.equal(sql('select status from public.study_tasks'), 'scheduled')
  assert.equal(sql('select count(*) from public.study_sessions'), '0')
  assert.equal(sql('select count(*) from public.review_items'), '0')
  session.p_task_revision = 2
  console.log('Stale session could not complete an edited task or create time and review records')
  const sessions = await race(() => api('/rpc/log_study_session', jwt, session))
  for (const result of sessions) assert.deepEqual(result, { status: 200, data: session.p_id })
  assert.equal(sql('select sum(minutes) from public.study_sessions'), '20')
  assert.equal(sql("select sum(estimated_minutes) from public.study_tasks where status='completed'"), '30')
  const attempt = {
    p_id: randomUUID(), p_review: sql('select id from public.review_items'), p_revision: 0,
    p_rating: 'strong', p_date: day, p_reflection: null, p_override_date: null, p_reason: null,
  }
  const reviews = await race(() => api('/rpc/record_review', jwt, attempt))
  for (const result of reviews) assert.deepEqual(result, { status: 200, data: attempt.p_id })
  assert.equal(sql('select count(*) from public.review_attempts'), '1')
  assert.equal(sql('select due_date - learned_on from public.review_items'), '1')
  console.log('Concurrent scheduling respected capacity. Duplicate session and review requests counted once.')
}

async function check(jwt) {
  const doc = JSON.parse(readFileSync(new URL('examples/roadmap-import-v1.example.json', root)))
  doc.request_id = randomUUID()
  const submit = (d, actor) => api('/rpc/import_roadmap', actor, { p_document: d })
  for (const actor of [null, 'invalid', token(owner, -600)]) {
    assert.equal((await submit(doc, actor)).status, 401)
  }
  assert.equal((await submit(doc, token(other))).status, 403)
  assert.equal((await api('/roadmaps', jwt, { title: 'Direct write' })).status, 403)
  assert.equal((await submit({ ...doc, user_id: owner }, jwt)).status, 400)
  assert.deepEqual(await api('/roadmaps', jwt), { status: 200, data: [] })
  console.log('PostgREST authorization and validation passed')

  const first = await race(() => submit(doc, jwt))
  assert.deepEqual(first.map(r => r.status), [200, 200])
  assert.deepEqual(first.map(r => r.data.replayed).sort(), [false, true])
  const saved = first[0].data
  assert.equal(saved.version_number, 1)
  assert.equal(saved.version_id, first[1].data.version_id)
  assert.equal((await submit(doc, token(other))).status, 403)
  assert.deepEqual(await api('/roadmaps', token(other)), { status: 200, data: [] })
  assert.equal((await submit({ ...doc, roadmap: { title: 'Conflict' } }, jwt)).status, 400)
  console.log('Simultaneous identical imports returned one commit and one replay')

  const versions = [0, 1].map(i => ({
    ...doc, request_id: randomUUID(),
    roadmap: { title: 'Revision ' + i, existing_roadmap_id: saved.roadmap_id, expected_latest_version: 1 },
  }))
  const append = await race(i => submit(versions[i], jwt))
  assert.deepEqual(append.map(r => r.status).sort(), [200, 400])
  const winner = append.findIndex(r => r.status === 200)
  assert.match(append[1-winner].data.message, /Roadmap changed/)
  assert.equal(append[winner].data.version_number, 2)
  assert.deepEqual((await submit(versions[winner], jwt)).data, { ...append[winner].data, replayed: true })
  assert.equal(sql('select count(*) from careeros_private.roadmap_import_receipts'), '2')
  assert.equal(sql('select count(*) from public.roadmap_versions'), '2')
  assert.equal(sql('select count(*) from public.roadmap_enrollments'), '0')
  console.log('Competing version appends committed once, rejected stale input and replayed safely')
  await learningRaces(jwt)
  await largeImport(submit, jwt)
}

async function withRest(database, actor, action) {
  const rest = spawn('postgrest', [], { stdio: 'inherit', env: {
    PATH: env.PATH, PGRST_SERVER_UNIX_SOCKET: socketPath, PGRST_JWT_SECRET: secret,
    PGRST_DB_URI: 'postgresql://authenticator@/' + database + '?host=' + dir,
    PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_LOG_LEVEL: 'error',
  } })
  await once(rest, 'spawn')
  const exited = once(rest, 'exit')
  try {
    const jwt = token(actor)
    await until(async () => {
      try { return (await api('/profiles', jwt)).data[0].user_id === actor }
      catch { return false }
    })
    return await action(jwt)
  } finally { rest.kill(); await exited }
}

async function roundTrip() {
  // Clone the empty schema before adding source data. Use separate keys
  // and a different Auth UUID, just as on a new recovery installation.
  sql('create database recovery template postgres')
  const backup = await withRest('postgres', owner, async jwt => {
    if (process.argv.includes('--browser')) await browser(jwt)
    else await check(jwt)
    const archive = await api('/rpc/export_workspace', jwt, {})
    assert.equal(archive.status, 200)
    return archive.data
  })
  env.PGDATABASE = 'recovery'
  sql(`
    update careeros_private.owner_registry set user_id='${other}';
    update public.profiles set user_id='${other}';
    insert into careeros_private.backup_keys(purpose,secret)
      select 'recover',secret from careeros_private.backup_keys where purpose='sign';
    update careeros_private.backup_keys set secret=extensions.gen_random_bytes(32) where purpose='sign';
  `)
  await withRest('recovery', other, async jwt => {
    const args = { p_archive: backup, p_confirm: true }
    const restore = payload => api('/rpc/restore_workspace', jwt, payload)
    assert.equal((await api('/rpc/restore_workspace', token(owner), args)).status, 403)
    const bad = backup.replace('"payload": {', '"payload": {"tampered":true,')
    assert.notEqual(bad, backup)
    assert.equal((await restore({ ...args, p_archive: bad })).status, 400)
    const preview = await restore({ ...args, p_confirm: false })
    assert.equal(preview.data.ready, true)
    assert.equal(preview.data.same_owner, false)
    assert.equal(sql('select count(*) from public.study_sessions'), '0')
    // A competing writer must prevent replay without consuming authorization.
    const writer = spawn('psql', psql, { env, stdio: ['pipe', 'pipe', 'inherit'] })
    const done = once(writer, 'exit')
    try {
      writer.stdin.write('begin; lock public.study_notes in row exclusive mode; select 1;\n')
      await once(writer.stdout, 'data')
      const conflict = await restore(args)
      assert.equal(conflict.data.code, '55P03')
      assert.equal(sql("select consumed from careeros_private.backup_keys where purpose='recover'"), 'f')
      assert.equal(sql('select count(*) from public.roadmaps'), '0')
      console.log('Recovery rejected a concurrent writer without using the key or restoring rows')
    } finally {
      writer.stdin.end('rollback;\n')
      await done
    }
    if (process.argv.includes('--browser')) await browser(jwt, backup)
    else {
      const result = await restore(args)
      assert.equal(result.data.restored, true, result.data.message)
    }
    assert.equal((await restore(args)).status, 403)
    const restored = JSON.parse((await api('/rpc/export_workspace', jwt, {})).data).payload
    assert.equal(restored.owner, other)
    const source = JSON.parse(backup).payload.tables
    assert.deepEqual(Object.keys(restored.tables), Object.keys(source))
    const ordered = rows => rows.map(r => JSON.stringify(r)).sort()
    for (const [name, rows] of Object.entries(source)) {
      for (const row of rows) {
        row.user_id = other
        if (name === 'public.study_task_history') row.snapshot.user_id = other
      }
      assert.deepEqual(ordered(restored.tables[name]), ordered(rows), 'Round-trip mismatch in ' + name)
    }
    console.log('HTTP restore, replay rejection and full row comparison passed across two databases')
  })
}

try {
  execFileSync('initdb', ['--encoding=UTF8', '--locale=C', '-U', 'postgres', '--auth-local=trust', '--auth-host=reject'], { env })
  execFileSync('pg_ctl', ['-l', dir + '/postgres.log', '-o', "-h '' -k " + dir + ' -c jit=off', 'start'], { env })
  try {
    prepare()
    await roundTrip()
  } finally {
    execFileSync('pg_ctl', ['-m', 'fast', 'stop'], { env })
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
