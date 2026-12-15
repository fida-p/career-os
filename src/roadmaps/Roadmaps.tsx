import { useEffect, useState } from 'react'
import { maxBytes, validateImport, type Curriculum } from './import'
import { changeStatus, lifecycle, type Status, importRoadmap, loadLibrary, loadVersion, type Context, type Library, type Version } from './library'
import { Compare, Outline } from './Curriculum'
import './Roadmaps.css'

function useVersion({ client, userId }: Context, version?: Version) {
  const [result, setResult] = useState<{ id: string; value: Curriculum | null }>()
  useEffect(() => {
    if (!version) return
    const controller = new AbortController()
    const finish = (value: Curriculum | null) => {
      if (!controller.signal.aborted) setResult({ id: version.id, value })
    }
    void loadVersion({ client, userId }, version, controller.signal).then(finish).catch(() => finish(null))
    return () => controller.abort()
  }, [client, userId, version])
  return version && result?.id === version.id ? result.value : undefined
}

function VersionStatus({ failed }: { failed: boolean }) {
  return failed ? <p className="auth-error" role="alert">Cannot load this version. Clear the selection and try again.</p>
    : <p role="status">Loading curriculum…</p>
}

function ImportForm({ context, library, source, setSource, onCancel, onSaved }: {
  context: Context; library: Library; source: string; setSource: (source: string) => void
  onCancel: () => void; onSaved: (message: string) => void
}) {
  const [preview, setPreview] = useState<ReturnType<typeof validateImport>>()
  const [selected, select] = useState<Version>()
  const previous = useVersion(context, selected)
  const [confirmed, confirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const doc = preview?.doc
  function resetPreview() {
    setPreview(undefined)
    setError('')
    confirm(false)
  }
  async function readFile(file: File) {
    resetPreview()
    setBusy(true)
    try {
      if (file.size > maxBytes) {
        setError('Maximum file size is 512 KiB.')
        return
      }
      setSource(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
    } catch { setError('Cannot read this file. Choose a UTF-8 JSON document.') }
    finally { setBusy(false) }
  }
  async function save() {
    if (!confirmed || !doc || busy || (selected && !previous)) return
    setBusy(true)
    setError('')
    try {
      const receipt = await importRoadmap(context.client, doc)
      onSaved(`${receipt.replayed ? 'Already imported' : 'Imported'} · ${doc.roadmap.title} v${receipt.version_number}. Activation is separate.`)
    } catch (e) {
      setError(e instanceof Error && e.name === 'Error' ? e.message : 'Save unconfirmed. Retry with the same request ID.')
      setBusy(false)
    }
  }
  return <section className="settings-panel" aria-labelledby="roadmap-input-heading" aria-busy={busy}>
    <div className="settings-heading"><h2 id="roadmap-input-heading">Import roadmap</h2>
      <button className="button" disabled={busy} onClick={onCancel}>Back to library</button>
    </div>
    <p className="muted">Use a v1 JSON document up to 512 KiB. Keep a private copy with the same request ID for retries. Editing stays in this tab until import.</p>
    <div className="settings-form">
      <label htmlFor="roadmap-file">Load a JSON file</label>
      <input type="file" id="roadmap-file" accept=".json,application/json" disabled={busy} onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void readFile(file)
      }}/>
      <label htmlFor="roadmap-json">Roadmap JSON</label>
      <textarea id="roadmap-json" rows={10} spellCheck={false} autoComplete="off" disabled={busy} value={source}
        onChange={e => { resetPreview(); setSource(e.target.value) }}/>
    </div>
    <div className="settings-actions">
      <button className="button primary" disabled={!source || busy} onClick={() => {
        resetPreview()
        setPreview(validateImport(source, library.catalog))
      }}>Preview</button>
      <button className="button" disabled={busy} onClick={() => {
        resetPreview()
        if (!source) {
          setSource(JSON.stringify({ schema_version: 1, request_id: crypto.randomUUID(), roadmap: { title: '' },
            stages: [{ title: '', phases: [{ title: '', modules: [{ title: '', topics: [{ title: '', key: 'topic-1',
              prerequisites: [], objectives: [{ key: 'objective-1', title: '', description: '' }] }] }] }] }] }, null, 2))
          return
        }
        try {
          const parsed = JSON.parse(source)
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
          setSource(JSON.stringify({ ...parsed, request_id: crypto.randomUUID() }, null, 2))
        } catch { setError('Enter a JSON object first.') }
      }}>{source ? 'New request ID' : 'Start from a blank template'}</button>
    </div>
    {source && <p className="muted">A new ID starts a separate import. Never change it for a retry.</p>}
    {!!preview?.errors.length && <div role="alert" className="auth-error">Check your document
      <ul>{preview.errors.map((message, i) => <li key={i}>{message}</li>)}</ul>
    </div>}
    {doc && <>
      <h2>Import preview</h2>
      <p>{doc.roadmap.existing_roadmap_id
        ? `Version ${doc.roadmap.expected_latest_version! + 1} of ${library.roadmaps.find(r => r.id === doc.roadmap.existing_roadmap_id)?.title} · ${doc.roadmap.existing_roadmap_id}`
        : 'New roadmap · Version 1'}</p>
      <Compare versions={library.versions} selected={selected} disabled={busy} onChange={version => { select(version); confirm(false) }}/>
      {selected && !previous && <VersionStatus failed={previous === null}/>}
      <Outline curriculum={doc} previous={previous ?? undefined} importing/>
      <p className="muted">Request ID · {doc.request_id}</p>
      {preview.replayOnly && <p role="alert">Stale version. Only an identical retry of an already saved request can succeed. Check the latest version before starting a new import.</p>}
      <label className="settings-checkbox"><input type="checkbox" disabled={busy || Boolean(selected && !previous)} checked={confirmed}
        onChange={e => confirm(e.target.checked)}/>
        {preview.replayOnly ? 'I am retrying an earlier submission with the same request ID.' :
          'I reviewed the curriculum and mappings. Publish this version without activation or evidence transfer.'}
      </label>
      <div className="settings-actions">
        <button className="button primary" onClick={save} disabled={!confirmed || busy || Boolean(selected && !previous)}>{busy ? 'Saving…' : preview.replayOnly ? 'Retry previous request' : 'Confirm import'}</button>
      </div>
    </>}
    {error && <p role="alert" className="auth-error">{error}</p>}
  </section>
}

type LibraryProps = { context: Context; library: Library; reload: (message?: string) => void }

function Lifecycle({ context, library, version, reload, busy, setBusy }: LibraryProps & {
  version: Version; busy: boolean; setBusy: (busy: boolean) => void
}) {
  const [desired, choose] = useState<Status>()
  const [error, setError] = useState('')
  const { current, active, choices } = lifecycle(library, version)
  const previous = library.versions.find(v => v.id === active)
  const actions = { active: 'Activate', paused: current === 'archived' ? 'Restore to paused' : 'Pause', completed: 'Complete', archived: 'Archive' }
  async function save() {
    if (!desired || busy) return
    setBusy(true)
    try {
      const failure = await changeStatus(context.client, library, version, desired)
      if (failure) setError(failure)
      else reload(`Status saved · ${desired} · ${version.title} v${version.version_number}`)
    } catch { setError('Change unconfirmed. Refresh the library before retrying.') }
    finally { setBusy(false) }
  }
  return <div aria-busy={busy}>
    <p><strong>Status · {current ?? 'Not enrolled'}</strong></p>
    {!desired ? <div className="settings-actions">{choices.map(status => (
      <button key={status} className="button" onClick={() => choose(status)}>{actions[status]}</button>
    ))}</div> : <div className="roadmap-changes">
      <p>{actions[desired]} {version.title} v{version.version_number}?</p>
      {desired === 'active' && active && <p>This will also pause {previous ? `${previous.title} v${previous.version_number} · ${previous.roadmap_id}` : 'the current active roadmap'}.</p>}
      <p>Learning history stays available. Competency is unchanged.</p>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="settings-actions">
        {error ? <button className="button" onClick={() => reload()}>Refresh library</button> :
          <button className="button primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Confirm change'}</button>}
        <button className="button" disabled={busy} onClick={() => { choose(undefined); setError('') }}>Cancel</button>
      </div>
    </div>}
  </div>
}

function Browser({ context, library, open, reload }: LibraryProps & { open: (value?: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [selected, select] = useState<Version>()
  const [comparison, compare] = useState<Version>()
  const current = useVersion(context, selected)
  const previous = useVersion(context, comparison)
  if (selected) return <section className="settings-panel">
    <div className="settings-heading"><h2>{selected.title} · v{selected.version_number}</h2>
      <button className="button" disabled={busy} onClick={() => { select(undefined); compare(undefined) }}>Back to library</button></div>
    {!current ? <VersionStatus failed={current === null}/> : <>
      <p className="muted">Roadmap ID · {selected.roadmap_id}</p>
      <Lifecycle context={context} library={library} version={selected} reload={reload} busy={busy} setBusy={setBusy}/>
      <Compare disabled={busy} versions={library.versions.filter(v => v.id !== selected.id)} selected={comparison} onChange={compare}/>
      {comparison && !previous && <VersionStatus failed={previous === null}/>}
      {selected.version_number === library.catalog.latest.get(selected.roadmap_id) && <div>
        <button className="button" disabled={busy} onClick={() => open(JSON.stringify({
          schema_version: 1, request_id: crypto.randomUUID(), ...current,
          roadmap: { ...current.roadmap, existing_roadmap_id: selected.roadmap_id, expected_latest_version: selected.version_number },
        }, null, 2))}>Draft next version</button>
      </div>}
      <Outline curriculum={current} previous={previous ?? undefined}/>
    </>}
  </section>
  return <section className="settings-panel" aria-labelledby="library-heading">
    <div className="settings-heading"><h2 id="library-heading">Roadmap library</h2>
      <div className="settings-actions"><button className="button" onClick={() => reload()}>Refresh</button>
        <button className="button primary" onClick={() => open()}>Import JSON</button></div>
    </div>
    {!library.roadmaps.length && <p className="settings-empty">No roadmaps yet. Import a JSON document or start with a blank template.</p>}
    {library.roadmaps.map(roadmap => <div className="roadmap-row" key={roadmap.id}>
      <h3>{roadmap.title}</h3>
      {roadmap.description && <p>{roadmap.description}</p>}
      <p className="muted">Roadmap ID · {roadmap.id}</p>
      {library.versions.filter(v => v.roadmap_id === roadmap.id).map(version => <div className="settings-heading" key={version.id}>
        <p>v{version.version_number} · {version.title} · {library.enrollments.find(e => e.version_id === version.id)?.status ?? version.status}</p>
        {version.status === 'published' && <button className="button" onClick={() => select(version)}>View version {version.version_number}</button>}
      </div>)}
    </div>)}
  </section>
}

export default function Roadmaps({ client, userId }: Context) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; library: Library | null }>()
  const [source, setSource] = useState('')
  const [editing, edit] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const finish = (library: Library | null) => {
      if (!controller.signal.aborted) setResult({ attempt, library })
    }
    void loadLibrary({ client, userId }, controller.signal).then(finish).catch(() => finish(null))
    return () => controller.abort()
  }, [client, userId, attempt])
  const reload = () => setAttempt(n => n + 1)
  const context = { client, userId }
  return <div className="roadmaps">
    {message && <p className="settings-success" role="status">{message}</p>}
    {result?.attempt !== attempt ? <p role="status">Loading roadmaps…</p>
      : !result.library ? <div role="alert">Could not load your library. <button className="button" onClick={reload}>Retry</button></div>
      : editing ? <ImportForm context={context} library={result.library} source={source} setSource={setSource}
        onCancel={() => edit(false)} onSaved={value => { setMessage(value); setSource(''); edit(false); reload() }}/>
      : <Browser context={context} library={result.library} reload={text => { setMessage(text ?? ''); reload() }}
        open={value => { setMessage(''); if (value) setSource(value); edit(true) }}/>}
  </div>
}
