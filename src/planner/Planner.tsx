import StudyMinutes, { type EntryActions } from '../StudyMinutes'
import { useEffect, useState, type FormEvent } from 'react'
import { isoWeekday, minutesLabel, weekdays, type CapacityContext } from '../capacityData'
import { loadPlanner, saveTask, type Scheduler } from './data'
import { conflict, dayCapacity, kinds, planned, shiftDate, weekCapacity, weekDates, type Task } from './model'
import './Planner.css'
import Recovery from './Recovery'
import {monthDates,shiftMonth} from './recovery'

type Props = CapacityContext & { route: string; entry?: EntryActions }
type Write = (task: Task) => Promise<void>
function emptyTask(date: string, lesson?: { id: string; title: string }): Task {
  return {
    id: crypto.randomUUID(), revision: 0, title: lesson?.title ?? '', kind: lesson ? 'course' : 'learning',
    scheduled_date: date, estimated_minutes: 30, status: 'scheduled', activity_id: lesson?.id ?? null,
    goal_id: null, project: null, deadline: null, roadmap_topic_id: null, override_reason: null,
  }
}
function Editor({ data, initial, today, save, cancel }: {
  data: Scheduler; initial: Task; today: string; save: Write; cancel: () => void
}) {
  const [task, setTask] = useState<Task>(() => ({ ...initial, status: 'scheduled' }))
  const [minutes, setMinutes] = useState(String(task.estimated_minutes))
  const patch = (change: Partial<Task>) => setTask({ ...task, ...change })
  const ids = task.roadmap_topic_id ? [task.roadmap_topic_id] : []
  if (task.activity_id) {
    for (const mapping of data.mappings) if (mapping.activity_id === task.activity_id) ids.push(mapping.roadmap_topic_id)
  }
  const missing = [...new Set(ids.flatMap(id => data.missing.get(id) ?? []))]
  const blocked = missing.length > 0
  const hasLogs = data.logs.some(log => log.task_id === task.id)
  const draft = { ...task, estimated_minutes: Number(minutes), override_reason: blocked ? task.override_reason?.trim() || null : null }
  const warning = conflict(data.tasks, data.plans, draft, today)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!warning && draft.title.trim() && (!blocked || draft.override_reason)) void save(draft)
  }
  return <form className="settings-panel settings-form entry-form" onSubmit={submit}>
    <h2>{task.revision ? 'Edit task' : 'New task'}</h2>
    {task.activity_id && <p>Course activity · {data.lessons.find(item => item.id === task.activity_id)?.title}</p>}
    <label>Task title<input required maxLength={200} placeholder="e.g. Practise SQL joins" value={task.title} onChange={e => patch({ title: e.target.value })}/></label>
    <StudyMinutes value={minutes} change={setMinutes}/>
    <div className="entry-fields">
      <label>Schedule date<input type="date" min={today} max="9999-12-31" required value={task.scheduled_date} onChange={e => patch({ scheduled_date: e.target.value })}/></label>
      <div className="entry-options">{['Today', 'Tomorrow'].map((label, i) => {
        const day = shiftDate(today, i)
        return <button key={label} type="button" className="button" aria-pressed={task.scheduled_date === day}
          onClick={() => patch({ scheduled_date: day })}>{label}</button>
      })}</div>
    </div>
    <details className="extras" open={!!initial.revision || !!initial.activity_id}>
      <summary>Task type, roadmap, deadline and more</summary>
      <div className="entry-fields">
        <label>Task type<select value={task.kind} onChange={e => patch({ kind: e.target.value as Task['kind'] })}>
          {kinds.map(kind => <option key={kind} value={kind}>{kind[0].toUpperCase() + kind.slice(1)}</option>)}
        </select></label>
        <label>Deadline (optional)<input type="date" max="9999-12-31" value={task.deadline ?? ''} onChange={e => patch({ deadline: e.target.value || null })}/></label>
      </div>
      <label>Roadmap topic<select disabled={hasLogs} value={task.roadmap_topic_id ?? ''} onChange={e => patch({ roadmap_topic_id: e.target.value || null, override_reason: null })}>
        <option value="">No topic</option>
        {data.published.map(v => <optgroup key={v.id} label={v.title + ' · v' + v.version_number + (data.active === v.id ? ' · Active' : '')}>
          {data.topics.filter(t => t.version_id === v.id).map(t =>
            <option key={t.id} value={t.id}>{t.title} · {data.missing.has(t.id) ? 'Blocked' : 'Eligible'}</option>)}
        </optgroup>)}
      </select></label>
      {hasLogs && <p className="muted">The topic stays linked to saved sessions.</p>}
      <div className="plan-fields">
        <label>Goal<select value={task.goal_id ?? ''} onChange={e => patch({ goal_id: e.target.value || null })}>
          <option value="">No goal</option>
          {data.goals.filter(g => g.status === 'active' || g.id === task.goal_id).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select></label>
        <label>Project name (optional)<input maxLength={200} value={task.project ?? ''} onChange={e => patch({ project: e.target.value || null })}/></label>
      </div>
    </details>
    {blocked && <>
      <p role="status">Blocked until a task is complete for each prerequisite. Missing {missing.map(id => data.topics.find(t => t.id === id)?.title).join(', ')}.</p>
      <label>Override reason<textarea required maxLength={1000} value={task.override_reason ?? ''} onChange={e => patch({ override_reason: e.target.value })}/></label>
    </>}
    {warning && <p role="alert">{warning} <a href="#settings">Manage availability</a></p>}
    <div className="settings-actions">
      <button className="button primary" disabled={!!warning || !draft.title.trim() || (blocked && !draft.override_reason)}>Save task</button>
      <button type="button" className="button" onClick={cancel}>Cancel</button>
    </div>
  </form>
}

function TaskRow({ data, task, edit, save }: { data: Scheduler; task: Task; edit: () => void; save: Write }) {
  const topic = data.topics.find(t => t.id === task.roadmap_topic_id)
  const goal = data.goals.find(g => g.id === task.goal_id)
  const scheduled = task.status === 'scheduled'
  return <li>
    <div>
      <h3>{task.title}</h3>
      <p className="muted">{task.estimated_minutes} min · {task.kind} · {task.status}{task.deadline && ' · Due ' + task.deadline}</p>
      {topic && <a href={'#learn/topic/' + topic.id}>{topic.title}</a>}
      {(goal || task.project) && <p>{[goal?.title,task.project].filter(Boolean).join(' · ')}</p>}
      {task.override_reason && <p>Prerequisite override · {task.override_reason}</p>}
    </div>
    <div className="plan-buttons">
      {scheduled && <a className="button" href={'#learn/task/' + task.id}>Log session</a>}
      {(scheduled || task.status === 'deferred') && <>
        <button className="button" onClick={edit}>{scheduled ? 'Edit' : 'Reschedule'}</button>
        {scheduled && !task.activity_id && <button className="button" onClick={() => {
          if (window.confirm('Complete this task? This closes it without adding study time or verifying competency.')) void save({ ...task, status: 'completed' })
        }}>Complete</button>}
        {scheduled && <button className="button" onClick={() => void save({ ...task, status: 'deferred' })}>Defer</button>}
        <button className="button" onClick={() => {
          if (window.confirm('Cancel this task permanently? Its history and logged sessions will remain.')) void save({ ...task, status: 'cancelled' })
        }}>Cancel task</button>
      </>}
    </div>
  </li>
}

function Totals({ tasks, logs, limit }: { tasks: Task[]; logs: Scheduler['logs']; limit: number | null }) {
  const total = planned(tasks)
  return <>
    <p className="muted">Planned {minutesLabel(total)} · Actual {minutesLabel(logs.reduce((sum, log) => sum + log.minutes, 0))} · Limit {limit === null ? 'unset' : minutesLabel(limit)}</p>
    {total > (limit ?? 0) && <p role="alert">Capacity conflict. Review the schedule or <a href="#settings">adjust availability</a>.</p>}
  </>
}

function Schedule({ client, route, data, today, reload, initialDate, entry, refresh }: {
  client: Props['client']; route: string; data: Scheduler; today: string; reload: (task: Task) => void; initialDate?: string; entry?: EntryActions; refresh: () => void
}) {
  const [, action, lessonId] = route.split('/')
  const selected = data.tasks.find(t => t.id === action)
  const lesson = data.lessons.find(a => a.id === lessonId)
  const [date, setDate] = useState(initialDate ?? selected?.scheduled_date ?? today)
  const [view, setView] = useState<'Day'|'Week'|'Month'>('Day')
  const weekly=view==='Week'
  const [editing, setEditing] = useState<Task | null>(() => {
    if (initialDate) return null
    if (action === 'new' && (!lessonId || lesson)) return emptyTask(today, lesson)
    return selected && ['scheduled','deferred'].includes(selected.status) ? selected : null
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const week = weekDates(date)
  const pending = data.tasks.filter(t => t.status === 'deferred' || (t.status === 'scheduled' && t.scheduled_date < today))
  function edit(task: Task | null) {
    setError('')
    setEditing(task)
    window.scrollTo(0, 0)
  }
  async function save(task: Task) {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      await saveTask(client, task)
      reload(task)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm the save. Reload before retrying.')
      setBusy(false)
    }
  }
  const row = (task: Task) => <TaskRow key={task.id} task={task} data={data} save={save} edit={() => edit(task)}/>
  return <fieldset className="planner" disabled={busy} aria-busy={busy}>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Saving task…</p>}
    {action === 'new' && lessonId && !lesson && <p role="alert">Course activity unavailable.</p>}
    {action && action !== 'new' && !selected && <p role="alert">Task unavailable.</p>}
    {editing ? <Editor data={data} initial={editing} today={today} save={save} cancel={entry?.cancel ?? (() => edit(null))}/> : <>
      <div className="settings-heading">
        <div className="plan-buttons">{(['Day','Week','Month'] as const).map(label =>
          <button key={label} className="button" aria-pressed={view === label} onClick={() => setView(label)}>{label}</button>)}</div>
        <button className="button primary" onClick={() => edit(emptyTask(date < today ? today : date))}>Add task</button>
      </div>
      <div className="plan-buttons">
        <button className="button" disabled={date <= '0001-01-07'} onClick={() => setDate(view==='Month'?shiftMonth(date,-1):shiftDate(date, weekly ? -7 : -1))}>Previous</button>
        <input aria-label="Planner date" type="date" min="0001-01-01" max="9999-12-31" value={date} onChange={e => {
          if (e.target.value && e.target.validity.valid) setDate(e.target.value)
        }}/>
        <button className="button" disabled={date >= '9999-12-25'} onClick={() => setDate(view==='Month'?shiftMonth(date,1):shiftDate(date, weekly ? 7 : 1))}>Next</button>
        <button className="button" onClick={() => setDate(today)}>Today</button>
      </div>
      {view==='Month'&&<section className="settings-panel"><h2>{date.slice(0,7)}</h2><div className="calendar-grid" role="group" aria-label="Monthly calendar">{weekdays.map(d=><strong key={d}>{d.slice(0,3)}</strong>)}{monthDates(date).map(day=>{const tasks=data.tasks.filter(t=>t.scheduled_date===day);return <button key={day} className="button calendar-day" data-outside={day.slice(0,7)!==date.slice(0,7)} aria-label={day+', '+tasks.length+' tasks'} onClick={()=>{setDate(day);setView('Day')}}><span>{Number(day.slice(8))}</span><small>{tasks.length?tasks.length+' tasks':''}</small></button>})}</div></section>}
      <div>
        <h2>Week of {week[0]}</h2>
        <Totals tasks={data.tasks.filter(t => week.includes(t.scheduled_date))} logs={data.logs.filter(l => week.includes(l.studied_on))} limit={weekCapacity(data.plans,date)}/>
        <p className="muted">{data.timezone} · Daily budgets and the lowest weekly limit in effect apply. <a href="#settings">Study availability</a></p>
      </div>
      {(weekly ? week : [date]).map(day => {
        const tasks = data.tasks.filter(t => t.scheduled_date === day)
        return <section key={day} className="settings-panel">
          <h2>{weekdays[isoWeekday(day)-1]} · {day}</h2>
          <Totals tasks={tasks} logs={data.logs.filter(l => l.studied_on === day)} limit={dayCapacity(data.plans,day)}/>
          {tasks.length ? <ul className="goals-list">{tasks.map(row)}</ul> : <p className="settings-empty">No tasks scheduled.</p>}
        </section>
      })}
      <Recovery data={data} today={today} client={client} reload={refresh}/>
      {pending.length > 0 && <details className="settings-panel"><summary>Missed and deferred ({pending.length})</summary>
        <ul className="goals-list">{pending.map(row)}</ul>
      </details>}
    </>}
  </fieldset>
}

function PlannerPage({ client, userId, route, entry }: Props) {
  const [attempt, setAttempt] = useState(0)
  const [saved, setSaved] = useState<Task | null>(null)
  const [result, setResult] = useState<{ attempt: number; data: Scheduler | null } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void loadPlanner({ client, userId }, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ attempt, data })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ attempt, data: null })
    })
    return () => controller.abort()
  }, [attempt, client, userId])
  const data = result?.data
  return <div className="plan-view">
    {saved && <p className="settings-success" role="status">Task {saved.status} · {saved.title}</p>}
    {result?.attempt !== attempt ? <p role="status">Loading planner…</p> :
      !data ? <><p role="alert">Planner could not be loaded.</p><button className="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></> :
      !data.today ? <p>Set your <a href="#settings">profile timezone</a> to start planning.</p> :
      <Schedule client={client} route={route} data={data} today={data.today} initialDate={saved?.scheduled_date} entry={entry} refresh={()=>{setSaved(null);setAttempt(n=>n+1)}}
        reload={task => {
          if (entry) entry.saved('Task scheduled · ' + task.title + ' · ' + task.scheduled_date)
          else { setSaved(task); setAttempt(n => n + 1) }
        }}/>}
  </div>
}

export default function Planner(props: Props) {
  return <PlannerPage key={props.route} {...props}/>
}
