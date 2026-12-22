import type { SupabaseClient } from '@supabase/supabase-js'

export class BackupError extends Error {}
export const maximumBytes = 16 * 1024 * 1024

export type Preview = {
  exported_at: string
  counts: Record<string, number>
  same_owner: boolean
  restored: boolean
  ready: boolean
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Inspect a copy only. Never serialize parsed data back into the signed file.
export function inspectArchive(raw: string, expectedOwner?: string) {
  if (new TextEncoder().encode(raw).length > maximumBytes) throw new BackupError('File exceeds the 16 MiB limit.')
  let envelope: unknown
  try { envelope = JSON.parse(raw) } catch { throw new BackupError('Select a valid JSON file.') }
  const payload = object(envelope) && envelope.payload
  if (!object(envelope) || typeof envelope.mac !== 'string' || !/^[0-9a-f]{64}$/.test(envelope.mac)
    || !object(payload) || payload.format !== 'CareerOS' || (payload.version !== 1 && payload.version !== 2 && payload.version !== 3 && payload.version !== 4)
    || typeof payload.owner !== 'string' || (expectedOwner && payload.owner !== expectedOwner)
    || !object(payload.tables) || !Array.isArray(payload.tables['public.profiles'])
    || payload.tables['public.profiles'].length !== 1) {
    throw new BackupError('Expected a CareerOS v1, v2, v3 or v4 backup. Download a new copy if needed.')
  }
}

export async function downloadBackup(client: SupabaseClient, userId: string) {
  const { data, error } = await client.rpc('export_workspace')
  if (error?.code === '54000') throw new BackupError('This workspace exceeds 16 MiB. Arrange an administrator backup.')
  if (error || typeof data !== 'string') throw new BackupError('Export failed. Check your connection and owner session, then retry.')
  inspectArchive(data, userId)
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = `careeros-${new Date().toISOString().replaceAll(':', '-')}.backup`
    link.click()
  } finally { window.setTimeout(() => URL.revokeObjectURL(url), 30_000) }
}

export async function checkBackup(client: SupabaseClient, archive: string, confirm = false): Promise<Preview> {
  const { data, error } = await client.rpc('restore_workspace', { p_archive: archive, p_confirm: confirm })
  if (error?.code === '22023') throw new BackupError('The file is damaged, incompatible or signed with a different key. Check your private recovery setup.')
  if (error?.code === '55000') throw new BackupError('This workspace contains records. Restore only to an empty workspace.')
  if (error?.code === '55P03') throw new BackupError('The workspace is busy. Close other sessions and validate again.')
  if (error || !object(data) || data.restored !== confirm || typeof data.same_owner !== 'boolean'
    || typeof data.ready !== 'boolean' || typeof data.exported_at !== 'string' || !Number.isFinite(Date.parse(data.exported_at))
    || !object(data.counts) || data.counts['public.profiles'] !== 1
    || Object.values(data.counts).some(count => typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0)) {
    throw new BackupError(confirm ? 'Restore could not be confirmed. Reload and check the workspace before retrying.'
      : 'Validation failed. Check your connection, session and recovery setup.')
  }
  return data as Preview
}
