import { useState, type FormEvent, type ReactNode } from 'react'
import { addContent, saveRecord, type Catalog, type Context, type Course, type Data, type Records, type Version } from './courseData'

export type EditorProps = { ctx: Context; data: Data; saved: (path?: string) => void; cancel: () => void }
type Choice = string | [string,string]
type Field = {
  key: string; label: string; choices?: Choice[]; required?: boolean; max?: number; min?: number;
  type?: 'text' | 'number' | 'date' | 'url' | 'long' | 'checkbox'; step?: number
}

function Editor({ title, cancel, children, submit }: {
  title: string; cancel: () => void; children: ReactNode; submit: (form: FormData, id: string) => Promise<void>
}) {
  const [newId] = useState(() => crypto.randomUUID())
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try { await submit(values,newId) }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to confirm save.') }
    finally { setBusy(false) }
  }
  return <form className="settings-form" aria-label={title} aria-busy={busy} onSubmit={save}>
    <h3>{title}</h3>
    <fieldset disabled={busy}>
      {children}
      <div className="settings-actions">
        <button type="submit" className="button primary">{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="button" onClick={cancel}>Cancel</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

function Fields({ fields, initial = {} }: { fields: Field[]; initial?: object }) {
  return fields.map(({ key, label, choices, required, type, max, min, step }) => {
    const value: unknown = Object.hasOwn(initial,key) ? Reflect.get(initial,key) : null
    const props = { name: key, required, defaultValue: String(value ?? '') }
    if (type === 'checkbox') return <label className="settings-checkbox" key={key}>
      <input type="checkbox" name={key} defaultChecked={value === true}/>{label}</label>
    return <label key={key}>{label}{required && ' *'}
      {choices ? <select {...props}>
        {!required && <option value="">None</option>}
        {choices.map(c => typeof c === 'string' ? <option key={c}>{c}</option> : <option key={c[0]} value={c[0]}>{c[1]}</option>)}
      </select> : type === 'long' ? <textarea rows={3} maxLength={max} {...props}/> :
        <input type={type ?? 'text'} {...props} min={min} max={type === 'number' ? max : undefined}
          maxLength={type !== 'number' ? max : undefined} step={step} pattern={key === 'currency' ? '[A-Z]{3}' : undefined}/>}
    </label>
  })
}

function serialize(fields: Field[], form: FormData) {
  return Object.fromEntries(fields.map(({key,type}) => {
    const value = String(form.get(key) ?? '').trim()
    return [key, type === 'checkbox' ? form.has(key) : !value ? null : type === 'number' ? Number(value) : value]
  }))
}

function catalogFields(data: Data, table: Catalog, editing?: Records[Catalog]): Field[] {
  const provider: Field = { key: 'provider_id', label: 'Provider', required: true, choices: data.course_providers
    .filter(p => !p.archived || (editing && 'provider_id' in editing && editing.provider_id === p.id))
    .map(p => [p.id,p.title]) }
  const title: Field = {key:'title',label:'Title',max:200,required:true}
  const deadline: Field = {key:'deadline',label:'Deadline',type:'date'}
  const extra: Field = {key:'extra_fees',label:'Extra fees',max:500}
  if (table === 'course_providers') return [
    {...title,label:'Provider name'}, {key:'resource_type',label:'Resource type',max:120,required:true},
  ]
  if (table === 'course_subscriptions') return [
    provider,{...title,label:'Plan name'},
    {key:'starts_on',label:'Access starts',type:'date'},{key:'ends_on',label:'Access ends',type:'date'},
    {key:'renewal',label:'Renewal',type:'date'},{key:'cost',label:'Cost',type:'number',min:0,step:0.01},
    {key:'currency',label:'Currency (three uppercase letters, required with cost)',max:3},
    {key:'financial_aid',label:'Financial aid',max:500}, extra,
    {key:'included_courses',label:'Included courses',type:'long',max:2000},
    {key:'coverage',label:'Coverage',required:true,choices:['unverified','verified','excluded']},
    {key:'recommended_limit',label:'Suggested active course limit for this provider',type:'number',min:1,max:100},
  ]
  if (table === 'course_opportunities') return [
    provider,title,{key:'url',label:'Official source URL',type:'url',required:true,max:2048},
    {key:'eligibility',label:'Eligibility',max:1000},{key:'relevance',label:'Relevance',max:1000},
    {key:'learning_cost',label:'Learning cost',max:500},{key:'certificate_cost',label:'Certificate cost',max:500},
    {key:'exam_cost',label:'Exam cost',max:500},{key:'coverage',label:'Subscription coverage',max:500},extra,deadline,
    {key:'checked_on',label:'Last checked',type:'date'},
    {key:'verification',label:'Verification',required:true,choices:['unverified','verified','outdated','unavailable']},
  ]
  const course = editing as Course | undefined
  const fields: Field[] = [provider,title]
  if (!course) fields.push({key:'kind',label:'Type',choices:['course','programme'],required:true})
  if (course?.kind !== 'programme') fields.push({key:'programme_id',label:'Parent programme (courses only)',choices:data.courses
    .filter(p => p.kind==='programme' && (!p.archived || p.id===course?.programme_id)).map(p => [p.id,p.title])})
  return [...fields,
    {key:'institution',label:'Institution',max:200},{key:'instructor',label:'Instructor',max:200},
    {key:'url',label:'Course URL',type:'url',max:2048},{key:'description',label:'Description',type:'long',max:4000},
    {key:'category',label:'Category',max:200},{key:'difficulty',label:'Difficulty',max:120},
    {key:'prerequisites',label:'Prerequisites',type:'long',max:2000},{key:'duration',label:'Duration',max:120},
    {key:'outcomes',label:'Learning outcomes',type:'long',max:2000},
    {key:'certificate',label:'Certificate availability',max:500},{key:'access_cost',label:'Access and cost',max:500},
  ]
}

export function CatalogEditor({ ctx,data,saved,cancel,table,entry,label }: EditorProps & {
  table: Catalog; entry?: Records[Catalog]; label: string
}) {
  const fields = catalogFields(data,table,entry)
  return <Editor title={(entry ? 'Edit ' : 'Add ') + label} cancel={cancel} submit={async (form,id) => {
    const values = serialize(fields,form)
    if (values.kind==='programme' && values.programme_id) throw new Error('Only courses can have a parent programme.')
    if (values.url && !/^https?:\/\/[^\s@/]+(\/[^\s]*)?$/.test(String(values.url))) throw new Error('Use an HTTP or HTTPS URL without credentials.')
    if (values.cost != null && !values.currency) throw new Error('Enter the currency with this cost.')
    if (values.verification==='verified' && !values.checked_on) throw new Error('Enter the verification date.')
    if (data.today && values.checked_on && String(values.checked_on)>data.today) throw new Error('Use a past or current verification date.')
    await saveRecord(ctx,table,entry?.id ?? id,!!entry,values)
    saved(table==='courses' ? '#learn/courses/' + (entry?.id ?? id) : undefined)
  }}>
    <p className="muted">* Required. Leave unknown values blank. Keep passwords and private login links out of the catalog.</p>
    <Fields fields={fields} initial={entry}/>
  </Editor>
}

export function EnrollmentEditor({ ctx,data,saved,cancel,version,report }: EditorProps & { version: Version; report: boolean }) {
  const fields: Field[] = report ? [
    {key:'percent',label:'Reported progress (%)',type:'number',required:true,min:0,max:100},
    {key:'reported_on',label:'Reported on',type:'date',required:true},
    {key:'source',label:'Source',required:true,max:200},
  ] : [
    {key:'status',label:'Status',required:true,choices:['considering','planned','enrolled','in progress','paused','completed','dropped']},
    {key:'enrolled_on',label:'Enrollment date',type:'date'},{key:'planned_start',label:'Planned start',type:'date'},
    {key:'deadline',label:'Deadline',type:'date'},{key:'completed_on',label:'Completion date (completed only)',type:'date'},
    {key:'priority',label:'Priority (1–5)',type:'number',min:1,max:5},{key:'notes',label:'Personal notes',type:'long',max:4000},
    {key:'structure_known',label:'All required activities are listed. Show calculated progress and stop adding activities.',type:'checkbox'},
  ]
  return <Editor title={report ? 'Report progress' : 'Edit enrollment'} cancel={cancel} submit={async (form,id) => {
    const values = serialize(fields,form)
    if (!report && (values.status==='completed') !== !!values.completed_on) throw new Error('A completion date is required only for completed enrollments.')
    if (report) await saveRecord(ctx,'course_reports',id,false,{ ...values,version_id:version.id })
    else await saveRecord(ctx,'course_versions',version.id,true,values)
    saved()
  }}>
    <Fields fields={fields} initial={report ? { reported_on: data.today } : version}/>
  </Editor>
}

export function ContentEditor({ ctx,data,saved,cancel,course,version }: EditorProps & { course: Course; version?: Version }) {
  const activities = data.activities.filter(a => a.version_id===version?.id)
  return <Editor title={version ? 'Add activity' : 'New version and enrollment'} cancel={cancel} submit={async (form,id) => {
    await addContent(ctx,course.id,id,version,form)
    saved('#learn/courses/' + course.id + '/' + (version?.id ?? id))
  }}>
    {version ? <Fields initial={{required:true}} fields={[
      {key:'title',label:'Activity title',required:true,max:200},
      {key:'kind',label:'Activity type',required:true,choices:['lesson','module','reading','video','quiz','lab','assignment','project','assessment','exam preparation']},
      {key:'parent_id',label:'Parent activity',choices:activities.map(a => [a.id,a.position + '. ' + a.title])},
      {key:'required',label:'Required for progress',type:'checkbox'},
    ]}/> : <p>Start a new version with its own enrollment and activities. All prior versions remain available.</p>}
    <p className="muted">{version ? 'Activity mappings affect scheduling and revision.' : 'Course mappings show coverage. Map individual activities separately for scheduling and revision.'} Mappings are fixed once saved.</p>
    {data.roadmaps.map(r => <details key={r.id}>
      <summary>Map to {r.title} · v{r.version_number}</summary>
      {data.topics.filter(t => t.version_id===r.id).map(t => <div key={t.id}>
        <label className="settings-checkbox"><input type="checkbox" name="topic" value={t.id}/>{t.title}</label>
        {data.objectives.filter(o => o.roadmap_topic_id===t.id).map(o =>
          <label key={o.id} className="settings-checkbox objective"><input type="checkbox" name="objective" value={o.id}/>{o.title}</label>)}
      </div>)}
    </details>)}
  </Editor>
}
