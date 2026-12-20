import StudyMinutes, { type EntryActions } from '../StudyMinutes'
import { useState, type FormEvent } from 'react'
import { minutesLabel } from '../capacityData'
import { criteriaMatch, currentNote, label, resourceHref, type Context, type Records, type Task, type Topic, type StudySession } from './data'
import { useLearning, useSave } from './useLearning'
import './Learning.css'

type Props = { entry?: EntryActions; context: Context; data: Records; reload: (message: string) => void }

function SessionForm({ context, data, reload, entry, task: linkedTask, topic: linkedTopic }: Props & { task?: Task; topic?: Topic }) {
  const [minutes, setMinutes] = useState('')
  const [source, setSource] = useState('')
  const [taskId, setTaskId] = useState('')
  const available = entry && !linkedTask ? data.tasks.filter(t => t.status === 'scheduled') : []
  const task = linkedTask ?? available.find(t => t.id === taskId)
  const topic = linkedTopic ?? data.catalog.find(t => t.id === task?.roadmap_topic_id)
  const { busy, error, save } = useSave(context, 'log_study_session', () => {
    if (entry) entry.saved('Session saved.')
    else reload('Session saved.')
  })
  const objectives = data.objectives.filter(o => o.roadmap_topic_id === topic?.id)
  function log(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim() || null
    void save(event, {
      p_task: task?.id ?? null, p_task_revision: task?.revision ?? null,
      p_topic: topic?.id ?? null, p_objective: text('objective'),
      p_date: text('date'), p_minutes: Number(text('minutes')), p_assistance: text('assistance'),
      p_source: text('source'), p_outcome: text('outcome'), p_notes: text('notes'), p_evidence: text('evidence'),
      p_complete: form.has('complete'),
    })
  }
  return <section className="settings-panel entry-form">
    <h2>Log a study session</h2>
    {linkedTask && <p>{linkedTask.title} · {linkedTask.estimated_minutes} min planned for {linkedTask.scheduled_date}</p>}
    {!data.today ? <p><a href="#settings">Set your timezone</a> to record learning dates.</p> :
      <form className="settings-form" onSubmit={log} aria-busy={busy}>
        <fieldset disabled={busy}>
          {available.length > 0 && <label>Link to a task (optional)
            <select value={taskId} onChange={e => setTaskId(e.target.value)}>
              <option value="">Independent study</option>
              {available.map(t => <option key={t.id} value={t.id}>{t.title} · {t.scheduled_date}</option>)}
            </select>
          </label>}
          {topic && <p className="muted">{topic.title} · Your first session starts a review.</p>}
          <StudyMinutes value={minutes} change={setMinutes} planned={task?.estimated_minutes} actual/>
          <div className="entry-fields session-fields">
            <label>Learning date<input name="date" type="date" min="0001-01-01" max={data.today} defaultValue={data.today} required/></label>
            <label>Assistance<select name="assistance" required defaultValue="">
              <option value="" disabled>Choose…</option>
              <option value="independent">Independent</option><option value="guided">Guided</option>
              <option value="hinted">With hints</option><option value="assisted">Other assistance</option>
            </select></label>
          </div>
          <label>Source or resource URL<input name="source" maxLength={2000} required pattern=".*\S.*" placeholder="Type a source or pick one below"
            value={source} onChange={e => setSource(e.target.value)}/></label>
          <div className="entry-options" role="group" aria-label="Source shortcuts">
            {['Practice', 'Docs', 'Video', 'Book'].map(item =>
              <button key={item} type="button" className="button" aria-pressed={source === item} onClick={() => setSource(item)}>{item}</button>)}
          </div>
          <label>Outcome<input name="outcome" maxLength={2000} required pattern=".*\S.*" placeholder="What did you learn or try?"/></label>
          {task && <label key={task.id} className="settings-checkbox"><input type="checkbox" name="complete"/>Complete this task{task.activity_id ? ' and its course activity' : ''}</label>}
          <details className="extras">
            <summary>Notes, evidence{objectives.length ? ' and objective' : ''} (optional)</summary>
            {objectives.length > 0 && <label>Objective<select key={task?.id ?? topic?.id} name="objective"><option value="">General topic study</option>
              {objectives.map(o => <option key={o.objective_id} value={o.objective_id}>{o.title}</option>)}
            </select></label>}
            <label>Notes<textarea name="notes" rows={3} maxLength={20000}/></label>
            <label>Evidence<textarea name="evidence" rows={2} maxLength={10000} placeholder="Explanation, practice link, commit or test results"/></label>
          </details>
          <div className="settings-actions">
            <button className="button primary">{busy ? 'Saving…' : 'Save session'}</button>
            {entry && <button type="button" className="button" onClick={entry.cancel}>Cancel</button>}
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>}
  </section>
}

function Notes({ context, data, reload, session, topic }: Props & { session?: StudySession; topic?: Topic }) {
  const thread = data.notes.filter(n => session ? n.session_id === session.id : n.roadmap_topic_id === topic?.id)
  const latest = currentNote(thread)
  const { busy, error, save } = useSave(context, 'append_study_note', () => reload(session ? 'Correction recorded.' : 'Draft saved.'))
  return <>
    <form className="settings-form" aria-busy={busy} onSubmit={e => {
      void save(e, {
        p_topic: topic?.id ?? null, p_session: session?.id ?? null, p_previous: latest?.id ?? null,
        p_body: String(new FormData(e.currentTarget).get('body') ?? '').trim(),
      })
    }}>
      <fieldset disabled={busy}>
        <label>{session ? 'Add a correction to this record' : 'Draft notes'}
          <textarea rows={session ? 2 : 5} name="body" required maxLength={20000} defaultValue={session ? '' : latest?.body}/>
        </label>
        <div className="settings-actions">
          <button className="button">{busy ? 'Saving…' : session ? 'Append correction' : 'Save draft'}</button>
        </div>
        <p className="muted">{session ? 'Original evidence and elapsed time remain unchanged.' : 'Saved drafts reopen with this topic. Earlier versions stay available.'}</p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
    {thread.length > 0 && <details open={!!session}>
      <summary>{session ? 'Corrections' : 'Draft history'} ({thread.length})</summary>
      {thread.map(n => <div key={n.id} className="learning-entry">
        <p className="muted">{new Date(n.created_at).toLocaleString()}</p>
        <p className="learning-text">{n.body}</p>
      </div>)}
    </details>}
  </>
}

function Source({ value }: { value: string }) {
  const url = resourceHref(value)
  return url ? <a href={url} target="_blank" rel="noopener noreferrer">{value}</a> : <>{value}</>
}

function History({ sessions, ...props }: Props & { sessions: StudySession[] }) {
  const { data } = props
  return <section className="settings-panel">
    <div className="settings-heading"><h2>Session history</h2>
      {!!sessions.length && <span className="muted">{minutesLabel(sessions.reduce((sum,s) => sum+s.minutes,0))} logged</span>}
    </div>
    {!sessions.length && <p className="muted">No sessions recorded here.</p>}
    {sessions.map(s => {
      const topic = data.catalog.find(t => t.id === s.roadmap_topic_id)
      const objective = data.objectives.find(o => o.roadmap_topic_id === s.roadmap_topic_id && o.objective_id === s.objective_id)
      const task = data.tasks.find(t => t.id === s.task_id)
      return <details className="learning-entry" key={s.id}>
        <summary>{s.studied_on} · {s.minutes} min · {s.outcome}</summary>
        <div className="learning-entry">
          {task && <p>{task.title}{s.completed_task && ' · Task completed'}</p>}
          {topic && <p><a href={`#learn/topic/${topic.id}`}>{topic.title}</a> · {label(data.published.get(topic.version_id))}</p>}
          {objective && <p>Objective · {objective.title}</p>}
          <p className="muted">{s.assistance} · Logged {new Date(s.created_at).toLocaleString()}</p>
          <p>Source · <Source value={s.source}/></p>
          {s.notes && <p className="learning-text">{s.notes}</p>}
          {s.evidence && <p className="learning-text">Evidence · <Source value={s.evidence}/></p>}
          <Notes {...props} session={s}/>
        </div>
      </details>
    })}
  </section>
}

function Topics({ data }: { data: Records }) {
  const [filter, setFilter] = useState(data.active ?? '')
  const [query, setQuery] = useState('')
  const shown = data.catalog.filter(t => (!filter || filter === t.version_id) && t.title.toLowerCase().includes(query.trim().toLowerCase()))
  const blocked = new Set(data.edges.filter(e => !data.finished.has(e.prerequisite_topic_id)).map(e => e.roadmap_topic_id))
  return <section className="settings-panel">
    <h2>Topics</h2>
    {!data.catalog.length ? <p><a href="#plan/roadmaps">Import a roadmap</a> to study its topics.</p> : <>
      <div className="settings-form learning-grid">
        <label>Roadmap<select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All published versions</option>
          {data.versions.map(v => <option key={v.id} value={v.id}>{label(v)}{v.id === data.active ? ' · Active' : ''}</option>)}
        </select></label>
        <label>Find a topic<input type="search" value={query} onChange={e => setQuery(e.target.value)}/></label>
      </div>
      {!shown.length && <p className="muted">No topics match these filters.</p>}
      <ul className="goals-list">{shown.map(t => <li key={t.id}>
        <div><a href={`#learn/topic/${t.id}`}>{t.title}</a><p className="muted">{label(data.published.get(t.version_id))}</p></div>
        <span className="muted">{blocked.has(t.id) ? 'Blocked for scheduling' : 'Eligible'}</span>
      </li>)}</ul>
    </>}
  </section>
}

function TopicDetail({ topic, ...props }: Props & { topic: Topic }) {
  const { data } = props
  const objectives = data.objectives.filter(o => o.roadmap_topic_id === topic.id)
  const edges = data.edges.filter(e => e.roadmap_topic_id === topic.id)
  const activities = new Set(data.mappings.filter(m => m.roadmap_topic_id === topic.id).map(m => m.activity_id))
  const linked = new Set(data.tasks.filter(t => t.activity_id && activities.has(t.activity_id)).map(t => t.id))
  const sessions = data.sessions.filter(s => s.roadmap_topic_id === topic.id || (s.task_id && linked.has(s.task_id)))
  const review = data.items.find(r => r.roadmap_topic_id === topic.id)
  const related = data.catalog.filter(t => t.topic_id === topic.topic_id && t.id !== topic.id)
  const tasks = data.tasks.filter(t => t.roadmap_topic_id === topic.id && t.status === 'scheduled')
  return <>
    <section className="settings-panel">
      <h2>{topic.title}</h2>
      <p className="muted">{label(data.published.get(topic.version_id))} · Competency unassessed</p>
      {topic.description && <p>{topic.description}</p>}
      {review && <a href={`#review/${review.id}`}>Review due {review.due_date}</a>}
      <h3>Prerequisites</h3>
      {!edges.length && <p className="muted">No prerequisites.</p>}
      {edges.map(e => <p key={e.prerequisite_topic_id}>
        <a href={`#learn/topic/${e.prerequisite_topic_id}`}>{data.catalog.find(t => t.id === e.prerequisite_topic_id)?.title}</a>
        {data.finished.has(e.prerequisite_topic_id) ? ' · Task completed' : ' · Scheduling blocked without an override'}
      </p>)}
      <h3>Objectives</h3>
      {objectives.map(o => <div className="learning-entry" key={o.objective_id}>
        <strong>{o.title}{o.target_level !== null && ` · Target L${o.target_level}`}</strong>
        <p className="learning-text">{o.description}</p>
        {o.rubric && <p className="muted">Criteria · {o.rubric}</p>}
      </div>)}
      {related.length > 0 && <details>
        <summary>History in other versions</summary>
        {related.map(t => {
          const other = data.objectives.filter(o => o.roadmap_topic_id === t.id)
          const matching = objectives.filter(o => other.some(previous => criteriaMatch(o, previous))).length
          return <div key={t.id} className="learning-entry">
            <a href={`#learn/topic/${t.id}`}>{label(data.published.get(t.version_id))} · {t.title}</a>
            <p>{matching} matching objectives. {matching < objectives.length || matching < other.length ? 'Review changed or unmatched criteria.' : 'Evidence remains with its original version.'}</p>
          </div>
        })}
      </details>}
      {sessions.length > 0 && <details>
        <summary>Resources from sessions</summary>
        {[...new Set(sessions.map(s => s.source))].map(source => <p key={source}><Source value={source}/></p>)}
      </details>}
      {tasks.map(t => <a key={t.id} href={`#learn/task/${t.id}`}>Log against {t.title} · {t.scheduled_date}</a>)}
    </section>
    <section className="settings-panel"><h2>Notebook</h2><Notes {...props} topic={topic}/></section>
    <SessionForm {...props} topic={topic}/>
    <History {...props} sessions={sessions}/>
  </>
}

function Workspace(props: Props) {
  const { context, data } = props
  const [, kind, id] = context.route.split('/')
  if (kind === 'topic') {
    const topic = data.catalog.find(t => t.id === id)
    return topic ? <TopicDetail {...props} topic={topic}/> : <p role="alert">Topic unavailable.</p>
  }
  if (kind === 'task') {
    const task = data.tasks.find(t => t.id === id)
    if (!task) return <p role="alert">Task unavailable.</p>
    const topic = data.catalog.find(t => t.id === task.roadmap_topic_id)
    if (props.entry) return task.status === 'scheduled'
      ? <SessionForm {...props} task={task} topic={topic}/>
      : <p role="alert">This task is no longer scheduled. Check the planner.</p>
    return <>
      {task.status === 'scheduled' ? <SessionForm {...props} task={task} topic={topic}/> : <p>{task.title} · {task.status}</p>}
      {topic && <a href={`#learn/topic/${topic.id}`}>Open {topic.title} and notebook</a>}
      <History {...props} sessions={data.sessions.filter(s => s.task_id === task.id)}/>
    </>
  }
  if (context.route === 'learn/independent') {
    if (props.entry) return <SessionForm {...props}/>
    return <><SessionForm {...props}/><History {...props} sessions={data.sessions}/></>
  }
  const scheduled = data.tasks.filter(t => t.status === 'scheduled')
  return <>
    <section className="settings-panel">
      <h2>Study a task</h2>
      {!scheduled.length ? <p>No scheduled tasks. <a href="#plan/new">Plan a task</a> or log independent study below.</p> :
        <ul className="goals-list">{scheduled.map(t => <li key={t.id}>
          <a href={`#learn/task/${t.id}`}>{t.title}</a><span className="muted">{t.scheduled_date} · {t.estimated_minutes} min planned</span>
        </li>)}</ul>}
    </section>
    <details><summary>Log independent study without a topic</summary><SessionForm {...props}/></details>
    <Topics data={data}/>
    <History {...props} sessions={data.sessions}/>
  </>
}

export default function Learn({ entry, ...context }: Context & { entry?: EntryActions }) {
  const { data, message, reload } = useLearning(context)
  return <div className="learning">
    {!entry && context.route !== 'learn' && <a href="#learn">All topics and sessions</a>}
    {message && <p className="settings-success" role="status">{message}</p>}
    {data === undefined ? <p role="status">Loading study records…</p> : !data ? <div>
      <p role="alert">Could not load study records. Check your connection and sign-in.</p>
      <button className="button" onClick={() => reload()}>Retry</button>
    </div> : <Workspace entry={entry} key={context.route} context={context} data={data} reload={reload}/>}
  </div>
}
