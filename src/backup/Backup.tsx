import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { BackupError, checkBackup, downloadBackup, inspectArchive, maximumBytes, type Preview } from './backupData'

export default function Backup({ client, userId, onRestoreStart }: { client: SupabaseClient; userId: string; onRestoreStart: () => void }) {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState<{ raw: string; info: Preview }>()
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [recovery, setRecovery] = useState<'restored' | 'unconfirmed'>()

  function reset() {
    setPreview(undefined)
    setConfirmed(false)
    setError('')
    setMessage('')
  }

  async function run(action: 'export' | 'validate' | 'restore') {
    if (pending) return
    reset()
    setPending(action)
    try {
      if (action === 'export') {
        await downloadBackup(client, userId)
        setMessage('Download requested. Check the file in your downloads and validate it below.')
      } else if (action === 'validate' && file) {
        if (file.size > maximumBytes) throw new BackupError('File exceeds the 16 MiB limit.')
        const raw = await file.text()
        inspectArchive(raw)
        const info = await checkBackup(client, raw)
        setPreview({ raw, info })
      } else if (action === 'restore' && preview?.info.ready && confirmed) {
        // Retire empty profile editors before replay, even if the response is lost.
        onRestoreStart()
        await checkBackup(client, preview.raw, true)
        setRecovery('restored')
      }
    } catch (cause) {
      if (action === 'restore') setRecovery('unconfirmed')
      setError(cause instanceof BackupError ? cause.message : 'Operation could not be confirmed. Reload and check before retrying.')
    } finally { setPending('') }
  }

  const info = preview?.info
  return <section className="settings-panel" aria-labelledby="backup-heading" aria-busy={!!pending}>
    <h2 id="backup-heading">Backup and recovery</h2>
    {recovery ? <>
      {recovery === 'restored' ? <p role="status">Workspace restored. Reload to see your records.</p> :
        <p role="alert">{error} Reload the workspace before making changes.</p>}
      <button className="button primary" onClick={() => window.location.reload()}>Reload workspace</button>
    </> : <>
      <p className="muted">Save a copy weekly and before large imports. The signed JSON file contains private records and evidence links in plain text. Store it securely, with the administrator recovery key kept separately. Save external files separately.</p>
      <div><button className="button" disabled={!!pending} onClick={() => void run('export')}>
        {pending === 'export' ? 'Preparing…' : 'Download backup'}
      </button></div>
      <h3>Check a backup or restore</h3>
      <p className="muted">Validation sends your file to this workspace for a signature check. Recovery requires an empty, isolated workspace with a recovery key provisioned by its administrator.</p>
      <label htmlFor="backup-file">Backup file</label>
      <input id="backup-file" type="file" accept=".backup,.json,application/json" disabled={!!pending}
        style={{ minWidth: 0, width: '100%' }}
        onChange={event => { reset(); setFile(event.target.files?.[0]) }}/>
      <div><button className="button" disabled={!!pending || !file} onClick={() => void run('validate')}>
        {pending === 'validate' ? 'Checking…' : 'Validate backup'}
      </button></div>
      {info && <>
        <p className="settings-success" role="status">Signature verified. Exported {new Date(info.exported_at).toLocaleString()}. No records changed.</p>
        <details>
          <summary>Included records</summary>
          <dl className="metrics">
            {Object.entries(info.counts).map(([name, count]) =>
              <div key={name}><dt>{name.split('.').pop()?.replaceAll('_', ' ')}</dt><dd>{count}</dd></div>)}
          </dl>
        </details>
        {info.ready ? <>
          <label className="settings-checkbox">
            <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/>
            Restore all records into this empty workspace{info.same_owner ? '.' : ' and transfer ownership to my current account.'}
          </label>
          <div><button className="button primary" disabled={!confirmed || !!pending} onClick={() => void run('restore')}>Restore backup</button></div>
        </> : <p className="muted">Recovery unavailable here. This workspace contains data or the recovery key has not been enabled.</p>}
      </>}
      {pending === 'restore' && <p role="status">Restoring records…</p>}
      {message && <p className="settings-success" role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
  </section>
}
