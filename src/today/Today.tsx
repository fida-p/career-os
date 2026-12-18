import { useEffect, useState, type ReactNode } from 'react'
import { minutesLabel, weekdays, type CapacityContext } from '../capacityData'
import { nextAction, totals, type Dashboard } from './model'
import './Today.css'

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
  return <Section title="This week" area="panel capacity" href="#settings" link="Availability">
    <div className="week-stats">
      <div>Planned<strong>{minutesLabel(planned)}</strong></div>
      <div>Actual<strong>{minutesLabel(actual)}</strong></div>
    </div>
    {(planned > 0 || actual > 0) && <div className="week-chart">
      {week.map((d, i) => <div key={d.day} aria-current={d.day === today ? 'date' : undefined}
        title={d.day + ' · ' + d.planned + ' min planned · ' + d.actual + ' min actual'}>
        <div className="week-bars" aria-hidden="true">
          <span style={{ height: d.planned * 100 / max + '%' }}/>
          <span style={{ height: d.actual * 100 / max + '%' }}/>
        </div>
        <span aria-hidden="true">{weekdays[i].slice(0,2)}</span>
        <span className="sr-only">{weekdays[i]}, {d.planned} minutes planned, {d.actual} minutes actual</span>
      </div>)}
    </div>}
    <dl className="metrics">
      <div><dt>Today’s budget</dt><dd>{day.budget === null ? 'Not set' : minutesLabel(day.budget)}</dd></div>
      <div><dt>Weekly ceiling</dt><dd>{ceiling === null ? 'Not set' : minutesLabel(ceiling)}</dd></div>
      {remaining !== null && <div><dt>{remaining < 0 ? 'Over weekly limit' : 'Unallocated'}</dt><dd>{minutesLabel(Math.abs(remaining))}</dd></div>}
    </dl>
    {day.budget !== null && day.planned > day.budget && <p role="alert">Today’s plan exceeds your daily budget.</p>}
    <p className="panel-note">Planned time includes completed tasks. Actual time comes from logged sessions.</p>
  </Section>
}

function Summary({ data }: { data: Dashboard }) {
  const next = nextAction(data)
  return <>
    <section className="next-action" aria-labelledby="next-heading">
      <div><div className="eyebrow">Up next</div><h2 id="next-heading">{next.title}</h2><p>{next.description}</p></div>
      <a className="button primary" href={next.href}>{next.action} <span aria-hidden="true">→</span></a>
    </section>
    <div className="dashboard">
      <Section area="plan" title="Today’s plan" href="#plan" link="Open planner">
        {!data.tasks.length && <p className="settings-empty">No tasks scheduled today.</p>}
        {data.tasks.map(t => <div className="today-row" key={t.id}>
          <div><a href={'#plan/' + t.id}>{t.title}</a>
            <p className="muted">{[t.kind, t.project, t.topic, t.estimated_minutes + ' min', t.overridden && 'Override recorded'].filter(Boolean).join(' · ')}</p>
          </div>
          {t.status === 'scheduled' ? <a className="button" href={'#learn/task/' + t.id}>Log session</a> : <span className="muted">{t.status}</span>}
        </div>)}
      </Section>
      <StudyWeek {...data}/>
      <Section area="revisions" title="Due revisions" href="#review" link="View queue">
        {!data.reviews.length && <p className="settings-empty">No reviews due today.</p>}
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
      <Section area="panel continue" title="Continue learning" href="#learn" link="Topics">
        <p className="muted">Active roadmap</p>
        <a href="#plan/roadmaps">{data.active ?? 'Choose a roadmap'}</a>
        {data.courses.map(c => <div className="today-row" key={c.id}>
          <a href={`#learn/courses/${c.course_id}/${c.id}`}>{c.title} · v{c.version_number}</a>
          <span className="muted">{c.status}</span>
        </div>)}
        <p className="panel-note"><a href="#learn/courses">My courses</a></p>
      </Section>
      {!!data.recent.length && <Section area="recent" title="Recent sessions">
        {data.recent.map(log => <div key={log.id} className="today-row">
          <div><p>{log.outcome}</p><p className="muted">{log.studied_on} · {log.minutes} min</p></div>
          <a href={log.roadmap_topic_id ? '#learn/topic/' + log.roadmap_topic_id : '#learn'}>View log</a>
        </div>)}
      </Section>}
    </div>
  </>
}

export default function Today({ client }: CapacityContext) {
  const [attempt, retry] = useState(0)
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
  const data = result?.attempt === attempt ? result.data : undefined
  return <main id="today" tabIndex={-1} className="content today">
    <header className="page-heading"><div><h1>Today</h1>
      {data?.timezone && <p>{new Date(data.today + 'T00:00Z').toLocaleDateString(undefined, {
        timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric',
      })} · {data.timezone}</p>}</div>
      {data?.timezone && <a className="button" href="#plan/new">+ Add task</a>}
    </header>
    {data === undefined ? <p role="status">Loading today’s plan…</p> :
      !data ? <section className="settings-panel"><p role="alert">Could not load Today. Check your connection and database setup.</p>
        <button className="button" onClick={() => retry(n => n + 1)}>Retry</button></section> :
      !data.timezone ? <section className="next-action">
        <div><div className="eyebrow">Getting started</div><h2>Set your local study day</h2>
          <p>Save your timezone and availability so tasks and reviews use the right dates.</p></div>
        <a className="button primary" href="#settings">Open settings</a>
      </section> : <Summary data={data}/>}
  </main>
}
