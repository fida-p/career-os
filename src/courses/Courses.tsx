import { useEffect, useState } from 'react'
import { availability, loadCourses, progress, saveRecord, type Catalog, type Context, type Course, type Data, type Records, type Version } from './courseData'
import { CatalogEditor, ContentEditor, EnrollmentEditor, type EditorProps } from './Forms'
import './Courses.css'

const tabs: { key: Catalog; name: string; label: string; path: string }[] = [
  {key:'courses',name:'My courses',label:'course or programme',path:'#learn/courses'},
  {key:'course_providers',name:'Providers',label:'provider',path:'#learn/courses/providers'},
  {key:'course_subscriptions',name:'Subscriptions',label:'subscription',path:'#learn/courses/subscriptions'},
  {key:'course_opportunities',name:'Opportunities',label:'opportunity',path:'#learn/courses/opportunities'},
]

function Mappings({ data,version,activity = null }: { data: Data; version: Version; activity?: string | null }) {
  const links = data.mappings.filter(m => m.version_id===version.id && m.activity_id===activity)
  return links.map(m => {
    const topic = data.topics.find(t => t.id===m.roadmap_topic_id)
    const roadmap = data.roadmaps.find(r => r.id===topic?.version_id)
    const objective = data.objectives.find(o => o.roadmap_topic_id===topic?.id && o.objective_id===m.objective_id)
    return <a className="muted" key={m.id} href={'#learn/topic/' + m.roadmap_topic_id}>
      {roadmap?.title} v{roadmap?.version_number} · {topic?.title}{objective && ' / ' + objective.title}
    </a>
  })
}

function CourseDetail({ data,course,versionId,ctx,saved,cancel,edit }: EditorProps & { course: Course; versionId?: string; edit: () => void }) {
  const [action,setAction] = useState<'version' | 'enrollment' | 'report' | 'activity' | null>(null)
  const versions = data.course_versions.filter(v => v.course_id===course.id)
  const version = versionId ? versions.find(v => v.id===versionId) : versions[0]
  const lessons = data.activities.filter(a => a.version_id===version?.id)
  const reports = data.course_reports.filter(r => r.version_id===version?.id)
  const controls = { ctx, data, saved, cancel: () => { setAction(null); cancel() } }
  const path = '#learn/courses/' + course.id
  if (action==='version') return <ContentEditor {...controls} course={course}/>
  if (version && action==='activity') return <ContentEditor {...controls} course={course} version={version}/>
  if (version && action) return <EnrollmentEditor {...controls} version={version} report={action==='report'}/>
  return <>
    <div className="settings-heading">
      <h2>{course.title}{course.archived && ' · Archived'}</h2>
      <button className="button" onClick={edit}>Edit details</button>
    </div>
    <p>{data.course_providers.find(p => p.id===course.provider_id)?.title} · {course.kind}</p>
    {course.url && <a href={course.url} rel="noreferrer" target="_blank">Open course site</a>}
    {course.description && <p>{course.description}</p>}
    {course.programme_id && <a href={'#learn/courses/' + course.programme_id}>View programme</a>}
    {data.courses.filter(c => c.programme_id===course.id).map(c => <a key={c.id} href={'#learn/courses/' + c.id}>{c.title}</a>)}
    <div className="settings-inline">
      {versions.map(v => <a key={v.id} aria-current={v.id===version?.id ? 'page' : undefined} className={'button' + (version?.id===v.id ? ' primary' : '')} href={path + '/' + v.id}>v{v.version_number}</a>)}
      {!course.archived && <button className="button" onClick={() => setAction('version')}>{versions.length ? 'New version' : 'Create enrollment'}</button>}
    </div>
    {!version ? <p>{versions.length ? 'Version unavailable. Choose another version.' : 'No enrollment yet.'}</p> : <>
      <div className="settings-heading">
        <h3>v{version.version_number} · {version.title} · {version.status}</h3>
        <button className="button" onClick={() => setAction('enrollment')}>Edit enrollment</button>
      </div>
      {version.deadline && <p>Deadline {version.deadline}</p>}
      <Mappings data={data} version={version}/>
      <div className="settings-heading">
        <p>{progress(lessons,data.completions,version.structure_known)}</p>
        <button className="button" onClick={() => setAction('report')}>Report progress</button>
      </div>
      {reports.map(r => <p key={r.id}>Manual · {r.percent}% · {r.source} · {r.reported_on}</p>)}
      <p className="muted">Competency unassessed. Course progress records activity only.</p>
      <div className="settings-heading"><h3>Activities</h3>
        {!course.archived && !version.structure_known && !['completed','dropped'].includes(version.status) &&
          <button className="button primary" onClick={() => setAction('activity')}>Add activity</button>}
      </div>
      {!lessons.length && <p className="settings-empty">No activities listed.</p>}
      {lessons.map(a => {
        const done = data.completions.find(c => c.activity_id===a.id)
        const tasks = data.tasks.filter(t => t.activity_id===a.id && ['scheduled','deferred'].includes(t.status))
        return <article key={a.id} className="course-row">
          <h3>{a.position}. {a.title}</h3>
          <p className="muted">{a.kind} · {a.required ? 'Required' : 'Optional'}
            {a.parent_id && ' · In ' + lessons.find(parent => parent.id===a.parent_id)?.title}</p>
          <Mappings data={data} version={version} activity={a.id}/>
          {done && <p>Completed {done.completed_on}</p>}
          {tasks.map(t => t.status==='scheduled' ?
            <a key={t.id} href={'#learn/task/' + t.id}>Log session · {t.scheduled_date}</a> :
            <a key={t.id} href={'#plan/' + t.id}>Reschedule deferred activity</a>)}
          {!done && !tasks.length && !course.archived && !['completed','dropped'].includes(version.status) &&
            <a href={'#plan/new/' + a.id}>Schedule activity</a>}
        </article>
      })}
    </>}
  </>
}

function CatalogPage({ ctx, data, route, saved }: Omit<EditorProps,'cancel'> & { route: string }) {
  const [, , page, versionId] = route.split('/')
  const tab = tabs.find(t => t.path==='#' + route) ?? tabs[0]
  const selected = tab.key==='courses' && page ? data.courses.find(c => c.id===page) : undefined
  const [editing,setEditing] = useState<Records[Catalog] | 'new' | null>(null)
  const [archive,setArchive] = useState<string | null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const hasProvider = data.course_providers.some(p => !p.archived)
  const items = [...data[tab.key]].sort((a,b) => Number(a.archived)-Number(b.archived) || a.title.localeCompare(b.title))
  const props = { ctx, data, saved, cancel: () => setEditing(null) }

  async function confirmArchive(row: Records[Catalog]) {
    setBusy(true)
    setError('')
    try { await saveRecord(ctx,tab.key,row.id,true,{archived:!row.archived}); saved() }
    catch { setError('Update could not be confirmed. Reload to check the record.') }
    finally { setBusy(false) }
  }
  return <>
    <nav className="settings-inline" aria-label="Course catalog">
      {tabs.map(t => <a key={t.key} href={t.path} className={'button' + (t.key===tab.key ? ' primary' : '')}
        aria-current={t.key===tab.key ? 'page' : undefined}>{t.name}</a>)}
    </nav>
    <section className="settings-panel">
      {editing ? <CatalogEditor {...props} label={tab.label} table={tab.key} entry={editing==='new' ? undefined : editing}/> :
       selected ? <CourseDetail {...props} course={selected} versionId={versionId} edit={() => setEditing(selected)}/> :
       tab.key==='courses' && page ? <p role="alert">Course unavailable.</p> : <>
        <div className="settings-heading">
          <h2>{tab.name}</h2>
          {tab.key==='course_providers' || hasProvider ?
            <button className="button primary" onClick={() => setEditing('new')}>Add {tab.label}</button> :
            <a href="#learn/courses/providers">Add a provider first</a>}
        </div>
        {!items.length && <p className="settings-empty">No records saved yet.</p>}
        {items.map(item => {
          const version = data.course_versions.find(v => v.course_id===item.id)
          const providerId = 'provider_id' in item ? item.provider_id : undefined
          const provider = data.course_providers.find(p => p.id===providerId)
          return <article key={item.id} className="course-row">
            <h3>{'kind' in item ? <a href={'#learn/courses/' + item.id}>{item.title}</a> : item.title}{item.archived && ' · Archived'}</h3>
            <p className="muted">{provider ? provider.title + (provider.archived ? ' · Archived provider' : '') : 'resource_type' in item ? item.resource_type : ''}</p>
            {'kind' in item && <p>{item.kind} · {version ? 'v' + version.version_number + ' · ' + version.status : 'No enrollment'}</p>}
            {'renewal' in item && <>
              <p>Coverage {item.coverage} · Renewal {item.renewal ?? 'unknown'} · {item.cost===null ? 'Cost unknown' : item.cost + ' ' + item.currency}</p>
              {item.recommended_limit && <p>Suggested limit of {item.recommended_limit} active courses at this provider.</p>}
            </>}
            {'verification' in item && <>
              <p>{availability(item,data.today)} · Deadline {item.deadline ?? 'unknown'}</p>
              <p>Learning {item.learning_cost ?? 'unknown'} · Certificate {item.certificate_cost ?? 'unknown'} · Exam {item.exam_cost ?? 'unknown'}</p>
              <a href={item.url} target="_blank" rel="noreferrer">Official source</a>
            </>}
            {archive===item.id ? <>
              <p>{item.archived ? 'Restore this record?' : 'Archive this record? Existing links and history are kept.'}</p>
              <div className="settings-inline">
                <button disabled={busy} className="button" onClick={() => void confirmArchive(item)}>Confirm</button>
                <button disabled={busy} className="button" onClick={() => setArchive(null)}>Cancel</button>
              </div>
              {error && <p role="alert">{error}</p>}
            </> : <div className="settings-inline">
              <button className="button" disabled={busy} onClick={() => setEditing(item)}>Edit</button>
              <button className="button" disabled={busy} onClick={() => {setArchive(item.id);setError('')}}>{item.archived ? 'Restore' : 'Archive'}</button>
            </div>}
          </article>
        })}
      </>}
    </section>
  </>
}

export default function Courses({client,userId,route}: Context & {route:string}) {
  const [attempt,setAttempt] = useState(0)
  const [result,setResult] = useState<{ attempt:number; data:Data | null } | null>(null)
  const [feedback,setFeedback] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void loadCourses({client,userId},controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({attempt,data})
    }).catch(() => { if (!controller.signal.aborted) setResult({attempt,data:null}) })
    return () => controller.abort()
  },[client,userId,attempt])
  function saved(path?: string) {
    setFeedback('Changes saved.')
    setAttempt(n => n+1)
    if (path) window.location.hash=path
  }
  return <div className="course-hub">
    {feedback && <p className="settings-success" role="status">{feedback}</p>}
    {result?.attempt !== attempt ? <p role="status">Loading courses…</p> : result.data ?
      <CatalogPage key={route} ctx={{client,userId}} data={result.data} route={route} saved={saved}/> :
      <div><p role="alert">Could not load the catalog.</p><button className="button" onClick={() => setAttempt(n => n+1)}>Retry</button></div>}
  </div>
}
