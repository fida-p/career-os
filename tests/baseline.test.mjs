import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { openSnapshot, pending, reviewedSchema, seal, snapshotQuery, tables } from '../scripts/baseline-backup.mjs'
import { baselineDigest, compareSource, encryptKey, decryptKey, fingerprint } from '../scripts/ship.mjs'

const legacyDir = mkdtempSync(join(tmpdir(), 'careeros-v01-schema-'))
const baselineFiles = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql') && f.slice(0,14)<='20261215000300').sort()
const legacyFiles = [...baselineFiles, ...pending]
for (const file of legacyFiles) writeFileSync(join(legacyDir,file),readFileSync(join('supabase/migrations',file)))
const schema = reviewedSchema(legacyDir)
rmSync(legacyDir,{ recursive:true,force:true })
const password = randomBytes(32).toString('hex')
const owner = randomUUID()

test('pins baseline and pending file contents, including Windows line endings', () => {
  const dir = mkdtempSync(join(tmpdir(), 'careeros-files-'))
  try {
    for (const file of legacyFiles) {
      const sql = readFileSync(join('supabase/migrations', file), 'utf8')
      writeFileSync(join(dir, file), sql.replace(/\r?\n/g, '\r\n'))
    }
    assert.deepEqual(reviewedSchema(dir), schema)
    writeFileSync(join(dir, '20261215000800_backup.sql'), 'changed')
    assert.throws(() => reviewedSchema(dir), /contents/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the historical rollout refuses a checkout containing later migrations', () => {
  assert.throws(() => reviewedSchema(), /Migration count changed/)
})

test('rejects tampering, wrong passwords, missing tables, invalid hashes and mixed owners', () => {
  const data = Object.fromEntries(tables.map(t => [t, []]))
  data[tables[0]].push({ user_id: owner })
  const rows = () => {
    const payload = JSON.stringify(data)
    return [{ payload, digest: createHash('sha256').update(payload).digest('hex') }]
  }
  const bytes = seal(rows(), schema, password)
  assert.ok(!bytes.includes(owner))
  assert.throws(() => openSnapshot(bytes, 'wrong'))
  bytes[bytes.length - 1] ^= 1
  assert.throws(() => openSnapshot(bytes, password))
  assert.throws(() => seal([{ ...rows()[0], digest: '' }], schema, password), /checksum/)
  data[tables[1]].push({ user_id: randomUUID() })
  assert.throws(() => seal(rows(), schema, password), /ownership/)
  delete data[tables[1]]
  assert.throws(() => seal(rows(), schema, password), /ownership/)
})

function cluster(input) {
  return execFileSync('/usr/bin/pg_virtualenv', ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    input, encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: process.env.HOME, LC_ALL: 'C.UTF-8' },
  })
}

function setup(files) {
  return [
    "create database baseline template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C';",
    '\\connect baseline',
    'create role anon; create role authenticated; create role service_role bypassrls;',
    'create schema extensions; create schema auth; create table auth.users(id uuid primary key);',
    "insert into auth.users values ('" + owner + "');",
    "create function auth.uid() returns uuid language sql stable as $$ select '" + owner + "'::uuid $$;",
    'create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text);',
    ...files.flatMap(({ file, sql }) => [sql,
      "insert into supabase_migrations.schema_migrations values ('" + file.slice(0, 14) + "');"]),
  ].join('\n')
}

const snapshot = 'select row_to_json(s) from (' + snapshotQuery().slice(0, -1) + ') s;'
function capture(input) {
  const result = cluster(input + '\n' + snapshot)
  return [JSON.parse(result.split('\n').find(line => line.startsWith('{"payload"')))]
}

test('restore encrypted snapshot into a second disposable cluster with foreign keys enforced', {
  skip: !existsSync('/usr/bin/pg_virtualenv') && 'requires pg_virtualenv',
}, () => {
  const example = readFileSync('examples/roadmap-import-v1.example.json').toString('base64')
  const source = capture([
    setup(schema),
    'insert into careeros_private.owner_registry(user_id) values (auth.uid());',
    "insert into public.profiles(user_id,preferences) values (auth.uid(),'{\"precise\":9007199254740993}');",
    "select public.import_roadmap(convert_from(decode('" + example + "','base64'),'UTF8')::jsonb);",
  ].join('\n'))
  const dir = mkdtempSync(join(tmpdir(), 'careeros-encrypted-'))
  try {
    const path = join(dir, 'test.careeros.enc')
    writeFileSync(path, seal(source, schema, password))
    const { rows, schema: savedSchema } = openSnapshot(readFileSync(path), password)
    assert.deepEqual(savedSchema, schema)
    const encoded = Buffer.from(rows[0].payload).toString('base64')
    // Only generated fixtures ever enter these disposable clusters. No external connection.
    const restored = capture([
      setup(savedSchema),
      'begin;',
      "create temp table snapshot as select convert_from(decode('" + encoded + "','base64'),'UTF8')::json as doc;",
      ...tables.flatMap(t => [
        'alter table ' + t + ' disable trigger user;',
        'insert into ' + t + ' select r.* from snapshot, lateral json_populate_recordset(null::' +
          t + ", doc->'" + t + "') r;",
        'alter table ' + t + ' enable trigger user;',
      ]),
      'commit;',
    ].join('\n'))
    assert.ok(restored[0].payload.includes('9007199254740993'))
    const decoded = JSON.parse(restored[0].payload)
    assert.equal(decoded['careeros_private.roadmap_import_receipts'].length, 1)
    for (const t of tables) {
      const sorted = values => values.map(row => JSON.stringify(row)).sort()
      assert.deepEqual(sorted(decoded[t]), sorted(JSON.parse(source[0].payload)[t]))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// Use a disposable Debian/Ubuntu cluster only. Pass no database or account environment.
test('SQL preflight accepts the four-file baseline and detects drift', {
  skip: !existsSync('/usr/bin/pg_virtualenv') && 'requires pg_virtualenv',
}, () => {
  const query = readFileSync('scripts/preflight.sql', 'utf8')
  const input = [
    "create database careeros_test template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C';",
    '\\connect careeros_test',
    'create role anon; create role authenticated; create role service_role bypassrls;',
    'create schema extensions; create schema auth; create table auth.users(id uuid primary key);',
    'create function auth.uid() returns uuid language sql as $$ select null::uuid $$;',
    'create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text);',
    ...schema.map(({ sql }) => sql),
    query,
    ...schema.map(({ file: f }) =>
      "insert into supabase_migrations.schema_migrations values ('" + f.slice(0, 14) + "');"),
    query,
    'insert into auth.users values (gen_random_uuid());',
    'insert into careeros_private.owner_registry(user_id) select id from auth.users;',
    query,
    'grant select on public.profiles to anon;',
    query,
  ].join('\n')
  const output = cluster(input)
  assert.deepEqual(output.split('\n').filter(s => /^(check_|careeros_)/.test(s)), [
    'check_history', 'check_owner', 'careeros_baseline_ok', 'check_tables_and_grants',
  ])
})

test('signing key escrow rejects a different password and corrupted ciphertext', () => {
  const secret = randomBytes(32).toString('hex')
  const sealed = encryptKey(secret, password)
  assert.equal(decryptKey(sealed, password), secret)
  assert.throws(() => decryptKey(sealed, 'invalid'))
  sealed[30] ^= 1
  assert.throws(() => decryptKey(sealed, password))
})

test('production postflight checks all versions, historical digest and RPC grants locally', {
  skip: !existsSync('/usr/bin/pg_virtualenv') && 'requires pg_virtualenv',
}, () => {
  const verify = readFileSync('scripts/postflight.sql', 'utf8')
  const files = pending
  assert.ok(!fingerprint().includes('select payload,'))
  const output = cluster([
    setup(schema),
    'insert into careeros_private.owner_registry(user_id) values (auth.uid());',
    "insert into public.profiles(user_id,timezone) values (auth.uid(),'UTC');",
    fingerprint(),
    ...files.flatMap(file => [readFileSync(join('supabase/migrations', file), 'utf8'),
      "insert into supabase_migrations.schema_migrations values ('" + file.slice(0, 14) + "');"]),
    fingerprint(),
    verify,
    'grant execute on function public.export_workspace() to anon;',
    verify,
  ].join('\n'))
  const lines = output.split('\n').filter(line => /^(?:[a-f0-9]{64}|t|f)$/.test(line))
  assert.equal(lines.length, 4)
  assert.equal(lines[0], lines[1])
  assert.deepEqual(lines.slice(2), ['t', 'f'])
})

test('backup gate separates authentication from schema without exposing decrypted data', () => {
  const data = Object.fromEntries(tables.map(t => [t, []]))
  data[tables[0]].push({ user_id: owner })
  const payload = JSON.stringify(data)
  const digest = createHash('sha256').update(payload).digest('hex')
  const bytes = seal([{ payload, digest }], schema, password)
  const stages = []
  const report = label => stages.push(label)
  assert.throws(() => baselineDigest(bytes, 'incorrect', schema, report))
  assert.match(stages.at(-1), /^backup unlock or integrity/)
  assert.throws(() => baselineDigest(bytes, password, [], report))
  assert.equal(stages.at(-1), 'backup schema mismatch')
  assert.equal(baselineDigest(bytes, password, schema, report), digest)
  for (const value of [owner, password, digest]) assert.ok(!stages.join(' ').includes(value))
})

test('fingerprint gate distinguishes query failures, invalid digests and changed data without retries', () => {
  const expected = randomBytes(32).toString('hex')
  for (const phase of ['initial', 'final', 'postflight']) {
    const stages = []
    const report = label => stages.push(label)
    let calls = 0
    const query = () => { calls++; throw Error('private information') }
    assert.throws(() => compareSource(query, expected, phase, report))
    assert.equal(calls, 1)
    assert.equal(stages.at(-1), phase + ' live fingerprint query')
    for (const digest of [null, 1, 'invalid', [expected]]) {
      assert.throws(() => compareSource(() => ({ digest }), expected, phase, report))
      assert.equal(stages.at(-1), phase + ' live fingerprint format')
    }
    assert.throws(() => compareSource(() => ({ digest: 'a'.repeat(64) }), expected, phase, report))
    assert.equal(stages.at(-1), phase + ' live data mismatch (preserve the backup)')
    compareSource(sql => {
      assert.equal(sql, fingerprint())
      return { digest: expected }
    }, expected, phase, report)
    assert.ok(!stages.join(' ').includes(expected))
    assert.ok(!stages.join(' ').includes('private information'))
  }
})
