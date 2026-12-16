// Private, offline-readable application backup for the four-migration baseline only.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

// Git blob IDs at the reviewed 42a9724 checkpoint. Normalize Windows checkouts.
const reviewed = [
  ['20261214000100_owner_profile_foundation.sql', '26af009c548f6aad79c30b0e729640a855c193d2'],
  ['20261215000100_atomic_study_capacity.sql', 'fab152b796ecc6870d451d9c325721d9088c12af'],
  ['20261215000200_roadmap_foundation.sql', '3229dddec5ecb6eae6a334db90fa0ac6a97851a5'],
  ['20261215000300_atomic_roadmap_import.sql', '754ea75f1750e3a34708398b50e051162dce625a'],
  ['20261215000350_import_performance.sql', '0afe696c362221fa1e582c7db9639d5a422c8326'],
  ['20261215000400_roadmap_lifecycle.sql', 'aaeb5d54c38441c87e4218f359fc9d7ec254f201'],
  ['20261215000500_planner.sql', '49ea997891cc5782c4f095503a22568527d8c3df'],
  ['20261215000600_learning.sql', 'cb2156c45ed885a5d154ad07bc4f85e2afcc47d2'],
  ['20261215000700_courses.sql', 'c75463433b202365a24d0dcdbfa32ddea5615981'],
  ['20261215000750_today.sql', '4fef4f0fe123cd24269660ad4e6ccf440af8b5b1'],
  ['20261215000800_backup.sql', '9d91f4986a052146f2e2c4f6bfb0c594d5f1951d'],
]
export const pending = reviewed.slice(4).map(([file]) => file)

export function reviewedSchema(dir = 'supabase/migrations') {
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort()
  if (files.length !== reviewed.length) throw Error('Migration count changed.')
  return reviewed.map(([file, hash], i) => {
    if (file !== files[i]) throw Error('Migration order changed.')
    const sql = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')
    const blob = 'blob ' + Buffer.byteLength(sql) + '\0' + sql
    if (createHash('sha1').update(blob).digest('hex') !== hash) throw Error('Migration contents changed.')
    return { file, sql }
  }).slice(0, 4)
}

export const tables = [
  'careeros_private.owner_registry', 'public.profiles', 'public.goals',
  'public.study_capacity_plans', 'public.daily_availability', 'public.roadmaps',
  'public.roadmap_versions', 'public.topics', 'public.learning_objectives',
  'public.roadmap_stages', 'public.roadmap_phases', 'public.roadmap_modules',
  'public.roadmap_topics', 'public.roadmap_objectives', 'public.topic_prerequisites',
  'public.roadmap_enrollments', 'careeros_private.roadmap_import_receipts',
]

// A single statement gives one MVCC snapshot. Preserve JSON numbers as original
// PostgreSQL text throughout, even when the CLI parses its outer result.
export function snapshotQuery() {
  const entries = tables.map(t =>
    "'" + t + "', (select coalesce(json_agg(r), '[]'::json) from " + t + ' r)')
  const visible = tables.map(t => "not pg_catalog.row_security_active('" + t + "'::regclass)")
  return [
    'with snapshot as materialized (select json_build_object(',
    entries.join(',\n'),
    ')::text as payload where ' + visible.join(' and '),
    "and (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)",
    "= array['20261214000100','20261215000100','20261215000200','20261215000300']",
    "and exists (select from careeros_private.owner_registry r join auth.users u on u.id = r.user_id))",
    "select payload, encode(sha256(convert_to(payload,'UTF8')),'hex') as digest from snapshot;",
  ].join('\n')
}

function validate(rows) {
  if (!Array.isArray(rows) || rows.length !== 1) throw Error('Missing snapshot.')
  const { payload, digest } = rows[0]
  if (typeof payload !== 'string' || createHash('sha256').update(payload).digest('hex') !== digest) {
    throw Error('Snapshot checksum failed.')
  }
  const obj = JSON.parse(payload)
  const owners = obj[tables[0]]
  if (Object.keys(obj).length !== tables.length || !Array.isArray(owners) || owners.length !== 1 ||
      !owners[0].user_id || !tables.every(t => Array.isArray(obj[t]) &&
        obj[t].every(row => row.user_id === owners[0].user_id))) {
    throw Error('Incomplete or unexpected ownership.')
  }
}

const magic = Buffer.from('CareerOS-baseline-v1\n')
function derive(passphrase, salt) {
  return scryptSync(passphrase, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 })
}

export function seal(rows, schema, passphrase) {
  validate(rows)
  if (passphrase.length < 20) throw Error('Use a long, unique backup passphrase.')
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', derive(passphrase, salt), iv)
  cipher.setAAD(magic)
  const plaintext = JSON.stringify({ schema, rows, created: new Date().toISOString() })
  return Buffer.concat([magic, salt, iv, cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()])
}

// No filesystem output, network connection or SQL execution during recovery.
export function openSnapshot(bytes, passphrase) {
  const n = magic.length
  if (!bytes.subarray(0, n).equals(magic)) throw Error('Unknown backup version.')
  const key = derive(passphrase, bytes.subarray(n, n + 16))
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(n + 16, n + 28))
  decipher.setAAD(magic)
  decipher.setAuthTag(bytes.subarray(-16))
  const plain = Buffer.concat([decipher.update(bytes.subarray(n + 28, -16)), decipher.final()])
  const archive = JSON.parse(plain.toString('utf8'))
  validate(archive.rows)
  return archive
}

export async function hiddenPrompt(message) {
  if (!process.stdin.isTTY || !process.stderr.isTTY) throw Error('Use an interactive terminal.')
  const terminal = createInterface({
    input: process.stdin, output: new Writable({ write(_data, _encoding, done) { done() } }),
    terminal: true, historySize: 0,
  })
  process.stderr.write(message + ' (hidden) ')
  try { return await terminal.question('') } finally {
    terminal.close()
    process.stderr.write('\n')
  }
}

export async function backup(query, schema) {
  const folder = resolve(process.env.LOCALAPPDATA || homedir(), 'CareerOS', 'Backups')
  if ((folder + sep).toLowerCase().startsWith((resolve('.') + sep).toLowerCase())) {
    throw Error('Choose a checkout outside the backup directory.')
  }
  const pass = await hiddenPrompt('Enter a new random backup passphrase saved separately, at least 20 characters')
  if (pass.length < 20 || /^(sb_|sbp_|eyJ)/.test(pass) || pass !== await hiddenPrompt('Re-enter the saved backup passphrase')) {
    throw Error('Use a matching, unique backup passphrase. No data requested.')
  }
  try {
    const rows = JSON.parse(query(snapshotQuery()))
    const bytes = seal(rows, schema, pass)
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    const name = 'baseline-' + Date.now() + '.careeros.enc'
    const path = join(folder, name)
    writeFileSync(path, bytes, { flag: 'wx', mode: 0o600, flush: true })
    const checked = openSnapshot(readFileSync(path), pass)
    if (checked.rows[0].payload !== rows[0].payload || JSON.stringify(checked.schema) !== JSON.stringify(schema)) {
      throw Error('Readback mismatch.')
    }
    console.log('Encrypted application snapshot saved and verified in CareerOS/Backups as ' + name)
  } catch {
    // CLI errors, parser exceptions and data values must never reach logs.
    throw Error('Backup failed or unverified. Keep the source unchanged and stop the release.')
  }
}
