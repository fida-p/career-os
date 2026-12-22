import FieldNotes from './FieldNotes'
import Lookout from '../Lookout'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { minutesLabel, weekdays, type CapacityContext } from '../capacityData'
import { nextAction, totals, type Dashboard } from './model'
import './Today.css'

const Planner = lazy(() => import('../planner/Planner'))
const Learn = lazy(() => import('../learning/Learn'))
type OpenEntry = (route: string) => void

function Section({ title, area, children, href, link }: {
  title: string; area: string; children: ReactNode; href?: string; link?: string
}) {
  return <section className={'section ' + area}>
    <header className="section-heading"><h2>{title}</h2>{href && <a href={href}>{link}</a>}</header>
    {children}
  </section>
}

function StudyWeek({ week, today }: Dashboard) {
  const { planned, actual, remaining, ceiling } = totals(week)
  const day = week.find(d => d.day === today)!
  const max = Math.max(1, ...week.flatMap(d => [d.planned, d.actual]))
  const [selected, setSelected] = useState(today)
  const detail = week.find(d => d.day === selected) ?? day
  return <Section title="This week" area="panel capacity" href="#settings" link="Availability">
    <div className="week-stats">
      <div>Planned<strong>{minutesLabel(planned)}</strong></div>
      <div>Logged<strong>{minutesLabel(actual)}</strong></div>
    </div>
    {(planned > 0 || actual > 0) && <>
      <div className="week-chart" role="group" aria-label="Select a day to see study time">
        {week.map((d, i) => <button type="button" key={d.day} aria-pressed={detail.day === d.day}
          onClick={() => setSelected(d.day)} aria-current={d.day === today ? 'date' : undefined}
          title={d.day + ' · ' + d.planned + ' min planned · ' + d.actual + ' min actual'}>
          <span className="week-bars" aria-hidden="true">
            <span style={{ height: d.planned * 100 / max + '%' }}/>
            <span style={{ height: d.actual * 100 / max + '%' }}/>
          </span>
          <span aria-hidden="true">{weekdays[i].slice(0,3)}</span>
          <span className="sr-only">{weekdays[i]}, {d.planned} minutes planned, {d.actual} minutes actual</span>
        </button>)}
      </div>
      <p className="day-detail" aria-live="polite"><strong>{detail.day === today ? 'Today' : weekdays[week.indexOf(detail)]}</strong> · {detail.planned} min planned · {detail.actual} min logged</p>
    </>}
    <dl className="metrics">
      <div><dt>Today’s limit</dt><dd>{day.budget === null ? 'Not set' : minutesLabel(day.budget)}</dd></div>
      <div><dt>Weekly limit</dt><dd>{ceiling === null ? 'Not set' : minutesLabel(ceiling)}</dd></div>
      {remaining !== null && <div><dt>{remaining < 0 ? 'Over weekly limit' : 'Time left to plan'}</dt><dd>{minutesLabel(Math.abs(remaining))}</dd></div>}
    </dl>
    {day.budget !== null && day.planned > day.budget && <p role="alert">Today’s plan exceeds your daily budget.</p>}
    <p className="panel-note">{planned || actual ? 'Select a day to compare planned and logged time.' : 'Your chart will appear when you plan a task or log a session.'}</p>
  </Section>
}

function NextStep({ next, label, open }: { open?: OpenEntry; next: ReturnType<typeof nextAction>; label: string }) {
  return <section className="next-action" aria-labelledby="next-heading">
    <Lookout/>
    <div className="next-copy">
      <div className="eyebrow">{label}</div>
      <h2 id="next-heading">{next.title}</h2>
      <p>{next.description}</p>
      {open && (next.href.startsWith('#learn/task/') || next.href === '#plan/new')
        ? <button className="button primary" aria-haspopup="dialog" onClick={() => open(next.href.slice(1))}>{next.action} <span aria-hidden="true">→</span></button>
        : <a className="button primary" href={next.href}>{next.action} <span aria-hidden="true">→</span></a>}
    </div>
  </section>
}

function Summary({ data, open }: { data: Dashboard; open: OpenEntry }) {
  const next = nextAction(data)
  // Match Field Notes only to the task Today actually recommends.
  const task = data.tasks.find(item => next.href === '#learn/task/' + item.id)
  return <>
    <NextStep next={next} label="Up next" open={open}/>
    <div className="dashboard">
      <div className="day-column">
        <Section area="plan" title="Today’s plan" href="#plan" link="Open planner">
          {!data.tasks.length && <p className="settings-empty">No tasks scheduled today. You can also <a href="#learn/independent">log independent study</a>.</p>}
          {data.tasks.map(t => <div className="today-row" key={t.id}>
            <svg className={'task-mark ' + t.status} aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="10" cy="10" r="8"/>
              <path d={t.status === 'completed' ? 'm6 10 3 3 5-6' : t.status === 'scheduled' ? 'M10 5v5l3 2' : 'M6 10h8'}/>
            </svg>
            <div><a href={'#plan/' + t.id}>{t.title}</a>
              <p className="muted">{[t.kind, t.project, t.topic, t.estimated_minutes + ' min', t.overridden && 'Override recorded'].filter(Boolean).join(' · ')}</p>
            </div>
            {t.status === 'scheduled' ? <button className="button" aria-haspopup="dialog" onClick={() => open('learn/task/' + t.id)}>Log session</button> : <span className="muted">{t.status}</span>}
          </div>)}
        </Section>
        <Section area="revisions" title="Reviews due" href="#review" link="View queue">
          {!data.reviews.length && <p className="settings-empty">No reviews due. Logging a session on a roadmap topic starts its reviews.</p>}
          {data.reviews.map(r => <div className="today-row" key={r.id}>
            <a href={'#review/' + r.id}>{r.title}</a>
            <span className="muted">{r.corrective && 'Corrective · '}{r.due_date < data.today ? 'Overdue · ' + r.due_date : 'Today'}</span>
          </div>)}
        </Section>
        <Section area="deadlines" title="Deadlines">
          {!data.deadlines.length && <p className="settings-empty">No open deadlines.</p>}
          {data.deadlines.map(d => <div className="today-row" key={d.href + d.title}>
            <a href={d.href}>{d.title}</a><time className="muted">{d.deadline < data.today && 'Overdue · '}{d.deadline}</time>
          </div>)}
        </Section>
        {!!data.recent.length && <Section area="recent" title="Recent sessions">
          {data.recent.map(log => <div key={log.id} className="today-row">
            <div><p>{log.outcome}</p><p className="muted">{log.studied_on} · {log.minutes} min</p></div>
            <a href={log.roadmap_topic_id ? '#learn/topic/' + log.roadmap_topic_id : '#learn'}>View log</a>
          </div>)}
        </Section>}
      </div>
      <div className="day-column">
        <FieldNotes key={data.today + ':' + (task?.id ?? '')} date={data.today} task={task && [task.title, task.topic].join(' ')}/>
        <StudyWeek key={data.today} {...data}/>
        <Section area="panel continue" title="Continue learning" href="#learn" link="Topics">
          <p className="muted">Active roadmap</p>
          <a href="#plan/roadmaps">{data.active ?? 'Choose a roadmap'}</a>
          {data.courses.map(c => <div className="today-row" key={c.id}>
            <a href={`#learn/courses/${c.course_id}/${c.id}`}>{c.title} · v{c.version_number}</a>
            <span className="muted">{c.status}</span>
          </div>)}
          <p className="panel-note"><a href="#learn/courses">My courses</a></p>
        </Section>
      </div>
    </div>
  </>
}

export default function Today({ client, userId }: CapacityContext) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [route, setRoute] = useState('')
  const [message, setMessage] = useState('')
  const [attempt, retry] = useState(0)
  function open(route: string) {
    setMessage('')
    setRoute(route)
    dialog.current?.showModal()
  }
  const saving = () => !!dialog.current?.querySelector('[aria-busy=true]')
  const entry = {
    cancel: () => { if (!saving()) dialog.current?.close() },
    saved: (feedback: string) => {
      dialog.current?.close()
      setMessage(feedback)
      retry(n => n + 1)
    },
  }
  const [result, setResult] = useState<{ attempt: number; data: Dashboard | null }>()
  useEffect(() => {
    const controller = new AbortController()
    const refresh = () => retry(n => n + 1)
    async function read() {
      try {
        const { data, error } = await client.rpc('read_today').abortSignal(controller.signal)
        if (error || !data || (data.timezone !== null && !data.week?.some((d: { day: string }) => d.day === data.today))) throw Error()
        if (!controller.signal.aborted) setResult({ attempt, data })
      } catch {
        if (!controller.signal.aborted) setResult({ attempt, data: null })
      }
    }
    void read()
    const timer = window.setTimeout(refresh, 300000)
    window.addEventListener('focus', refresh)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [attempt, client])
  // Keep an open exercise in place during the periodic and window-focus reads.
  // An unsuccessful read still replaces the dashboard with the error state.
  const data = result?.data === null && result.attempt !== attempt ? undefined : result?.data
  return <main id="today" tabIndex={-1} className="content today">
    <header className="page-heading"><div><h1>Today</h1>
      {data?.timezone && <p>{new Date(data.today + 'T00:00Z').toLocaleDateString(undefined, {
        timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric',
      })} · {data.timezone}</p>}</div>
      {data?.timezone && <div className="today-actions">
        <button className="button" aria-haspopup="dialog" onClick={() => open('plan/new')}>+ Add task</button>
        <button className="button" aria-haspopup="dialog" onClick={() => open('learn/independent')}>Log study</button>
      </div>}
    </header>
    <dialog className="today-entry" ref={dialog} aria-label={route === 'plan/new' ? 'New task' : 'Log a study session'}
      onClose={() => setRoute('')} onCancel={event => { if (saving()) event.preventDefault() }}>
      <button className="close-entry" type="button" aria-label="Close" onClick={entry.cancel}>×</button>
      <Suspense fallback={<p role="status">Loading form…</p>}>
        {route && (route === 'plan/new'
          ? <Planner client={client} userId={userId} route={route} entry={entry}/>
          : <Learn client={client} userId={userId} route={route} entry={entry}/>)}
      </Suspense>
    </dialog>
    {message && <p className="settings-success" role="status">{message}</p>}
    {data === undefined ? <p role="status">Loading today’s plan…</p> :
      !data ? <section className="settings-panel"><p role="alert">Could not load Today. Check your connection and database setup.</p>
        <button className="button" onClick={() => retry(n => n + 1)}>Retry</button></section> :
      !data.timezone ? <><NextStep label="Getting started" next={{
        title: 'Set your local study day',
        description: 'In Settings, choose Use device timezone, then Save profile. This keeps your tasks and reviews on the right day.',
        href: '#settings', action: 'Open settings',
      }}/><FieldNotes/></> : <Summary data={data} open={open}/>}
  </main>
}
