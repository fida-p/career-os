import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkBackup, inspectArchive, maximumBytes } from '../src/backup/backupData.ts'

const payload = { owner: 'test-owner', version: 1, format: 'CareerOS', tables: { 'public.profiles': [{}] } }
const raw = JSON.stringify({ payload, mac: 'a'.repeat(64) })
const preview = {
  ready: true, restored: false, same_owner: false,
  exported_at: '2026-12-15T00:00:00Z', counts: { 'public.profiles': 1 },
}

test('backup rejects malformed, oversized and unexpected archive shapes locally', () => {
  inspectArchive(raw)
  assert.throws(() => inspectArchive(raw, 'different-owner'))
  assert.throws(() => inspectArchive('{"payload":'))
  inspectArchive(raw.replace('"version":1', '"version":2'))
  inspectArchive(raw.replace('"version":1', '"version":3'))
  inspectArchive(raw.replace('"version":1', '"version":4'))
  assert.throws(() => inspectArchive(raw.replace('"version":1', '"version":5')))
  assert.throws(() => inspectArchive(raw.replace('[{}]', '[]')))
  assert.throws(() => inspectArchive('é'.repeat(maximumBytes / 2 + 1)), /16 MiB/)
})

test('preview submits the exact file with no confirmation and requires a valid summary', async () => {
  const archive = raw.replace('{}', '{"number":12345678901234567890}')
  const client = { rpc: async (name, args) => {
    assert.equal(name, 'restore_workspace')
    assert.deepEqual(args, { p_archive: archive, p_confirm: false })
    return { data: preview }
  } }
  assert.deepEqual(await checkBackup(client, archive), preview)
  for (const counts of [null, {}, { 'public.profiles': 1, 'public.goals': -1 }]) {
    await assert.rejects(checkBackup({ rpc: async () => ({ data: { ...preview, counts } }) }, raw))
  }
})

test('restore cannot mistake a preview, lost response, or rejected operation for success', async () => {
  for (const response of [{ data: preview }, { data: null }, { error: { code: '22023' } }]) {
    await assert.rejects(checkBackup({ rpc: async () => response }, raw, true))
  }
  const result = await checkBackup({ rpc: async (_, args) => {
    assert.equal(args.p_confirm, true)
    return { data: { ...preview, ready: false, restored: true } }
  } }, raw, true)
  assert.equal(result.restored, true)
})
