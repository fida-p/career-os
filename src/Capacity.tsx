import { useEffect, useState, type FormEvent } from 'react'
import { activePlan, dailyBudgets, isoWeekday, loadCapacity, localDate, minutesLabel, parseMinutes, saveCapacity, weekdays, type CapacityContext, type CapacityPlan } from './capacityData'
import './Capacity.css'

type Loaded = Awaited<ReturnType<typeof loadCapacity>>
function useCapacity({ client, userId }: CapacityContext) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; data: Loaded | null } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    void loadCapacity(client, userId, controller.signal).then(data => { if (active) setResult({ attempt, data }) }).catch(() => { if (active) setResult({ attempt, data: null }) })
    return () => { active = false; controller.abort() }
  }, [client, userId, attempt])
  return { result: result?.attempt === attempt ? result : null, reload: () => setAttempt(n => n + 1) }
}
function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(timer) }, [])
  return now
}
function dateFor(zone: string | null, now: Date) { try { return zone ? localDate(zone, now) : null } catch { return null } }

function PlanForm({ client, today, plans, source, correcting, onSaved, onCancel }: CapacityContext & { today: string; plans: CapacityPlan[]; source?: CapacityPlan; correcting: boolean; onSaved: () => void; onCancel: () => void }) {
  const [date, setDate] = useState(correcting && source ? source.effective_from : today)
  const [weekly, setWeekly] = useState(source ? String(source.weekly_capacity_minutes) : '')
  const [days, setDays] = useState(() => source ? dailyBudgets(source).map(n => n === null ? '' : String(n)) : weekdays.map(() => ''))
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const weeklyValue = parseMinutes(weekly, 10080)
  const dailyValues = days.map(d => parseMinutes(d, 1440))
  const total = dailyValues.every(n => n !== null) ? dailyValues.reduce<number>((sum, n) => sum + (n ?? 0), 0) : null
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!date || date < today || weeklyValue === null || dailyValues.some(n => n === null)) { setError('Enter a current or future date and valid whole-minute budgets for every day.'); return }
    if (!correcting && plans.some(p => p.effective_from === date)) { setError('A plan already exists on this date. Cancel and choose Correct on that plan.'); return }
    if (correcting && !confirmed) { setError('Confirm that you want to correct the existing plan.'); return }
    setBusy(true); setError('')
    try { await saveCapacity(client, date, weeklyValue, dailyValues as number[], correcting); onSaved() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to confirm save. Reload before retrying.'); setBusy(false) }
  }
  return <form className="settings-form capacity-form" onSubmit={submit} aria-busy={busy}>
    <h3>{correcting ? 'Correct existing plan' : 'New capacity plan'}</h3>
    <fieldset disabled={busy}>
      <label htmlFor="capacity-date">Effective from</label><input id="capacity-date" type="date" min={today} required disabled={correcting} value={date} onChange={e => setDate(e.target.value)}/>
      <label htmlFor="weekly-minutes">Weekly study limit (minutes)</label><input id="weekly-minutes" type="number" min={0} max={10080} step={1} required value={weekly} onChange={e => setWeekly(e.target.value)}/>
      <p className="muted">60 minutes = 1 hour. Enter 0 for an unavailable day.</p>
      <div className="capacity-days">{weekdays.map((day, i) => <div key={day}><label htmlFor={`minutes-${i}`}>{day} (min)</label><input id={`minutes-${i}`} type="number" min={0} max={1440} step={1} required value={days[i]} onChange={e => setDays(old => old.map((v, j) => j === i ? e.target.value : v))}/></div>)}</div>
      <p className="muted">Daily budgets total: {total === null ? 'Not set' : minutesLabel(total)}. Effective weekly ceiling: {total === null || weeklyValue === null ? 'Not set' : minutesLabel(Math.min(total, weeklyValue))}.</p>
      {correcting && <label className="settings-checkbox"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> Replace the budgets for this effective date. Earlier dates will not change.</label>}
      <div className="settings-actions"><button type="submit" className="button primary">{busy ? 'Saving…' : 'Save capacity plan'}</button><button type="button" className="button" onClick={onCancel}>Cancel</button></div>
    </fieldset>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </form>
}

export function CapacitySettings({ client, userId }: CapacityContext) {
  const { result, reload } = useCapacity({ client, userId })
  const now = useClock()
  const [editor, setEditor] = useState<{ source?: CapacityPlan; correcting: boolean } | null>(null)
  const [feedback, setFeedback] = useState('')
  const data = result?.data
  const today = dateFor(data?.timezone ?? null, now)
  const current = data && today ? activePlan(data.plans, today) : undefined
  function saved() { setEditor(null); setFeedback('Save accepted. Reloading saved plans…'); reload() }
  return <section className="settings-panel" aria-labelledby="study-availability-heading">
    <div className="settings-heading"><h2 id="study-availability-heading">Study availability</h2><button className="button" disabled={!today || !!editor} onClick={() => { setEditor({ correcting: false }); setFeedback('') }}>New plan</button></div>
    <p className="muted">Set weekly and daily limits independently. Changes apply from the selected date; earlier plans remain available.</p>
    {!result ? <p role="status">Loading capacity plans…</p> : !data ? <><p role="alert">Could not load capacity plans.</p><button className="button" onClick={reload}>Retry</button></> : <>
      {!today && <p role="status">Save a valid timezone in your personal profile first.</p>}
      {today && <p className="muted">Local date: {today} · {data.timezone}</p>}
      {current && <button className="button" disabled={!!editor || !today} onClick={() => { setEditor({ source: current, correcting: false }); setFeedback('') }}>Copy current plan to a new date</button>}
      {!data.plans.length ? <p className="settings-empty">No capacity plans saved.</p> : <ul className="goals-list">{data.plans.map(plan => {
        const budgets = dailyBudgets(plan)
        const total = budgets.every(n => n !== null) ? budgets.reduce<number>((sum, n) => sum + (n ?? 0), 0) : null
        return <li key={plan.id}><div><p className="goal-meta">{!today ? 'Saved' : plan.id === current?.id ? 'Current' : plan.effective_from > today ? 'Upcoming' : 'Historical'} · {plan.effective_from}</p><h3>{minutesLabel(plan.weekly_capacity_minutes)} weekly limit</h3><p>{total === null ? 'Incomplete daily budgets' : `Effective ceiling: ${minutesLabel(Math.min(total, plan.weekly_capacity_minutes))}`}</p><details><summary>Daily budgets</summary><dl className="capacity-history">{weekdays.map((d, i) => <div key={d}><dt>{d}</dt><dd>{budgets[i] === null ? 'Not set' : minutesLabel(budgets[i] as number)}</dd></div>)}</dl></details></div>{today && plan.effective_from >= today && <button className="button" disabled={!!editor} onClick={() => { setEditor({ source: plan, correcting: true }); setFeedback('') }}>Correct</button>}</li>
      })}</ul>}
      {editor && today && <PlanForm client={client} userId={userId} today={today} plans={data.plans} source={editor.source} correcting={editor.correcting} onSaved={saved} onCancel={() => setEditor(null)}/>}
      {feedback && <p className="settings-success" role="status">{data ? 'Capacity plan saved.' : feedback}</p>}
    </>}
  </section>
}

export function TodayCapacity({ client, userId }: CapacityContext) {
  const { result, reload } = useCapacity({ client, userId })
  const now = useClock()
  const data = result?.data
  const today = dateFor(data?.timezone ?? null, now)
  const plan = data && today ? activePlan(data.plans, today) : undefined
  const budgets = plan ? dailyBudgets(plan) : null
  const complete = budgets !== null && budgets.every(n => n !== null)
  const daily = today && complete ? budgets[isoWeekday(today) - 1] : null
  const ceiling = plan && complete ? Math.min(plan.weekly_capacity_minutes, budgets.reduce<number>((sum, n) => sum + (n ?? 0), 0)) : null
  return <>
    {!result ? <p role="status">Loading availability…</p> : !data ? <><p role="alert">Could not load availability.</p><button className="button" onClick={reload}>Retry</button></> : <>
      <div className="capacity-value">{daily === null ? '—' : minutesLabel(daily)}</div>
      <p className="muted capacity-note">{!today ? 'Set your profile timezone' : !plan ? 'No effective plan for today' : !complete ? 'Daily budgets incomplete' : 'Configured daily budget'}</p>
      <dl className="metrics"><div><dt>Weekly ceiling</dt><dd>{ceiling === null ? 'Not set' : minutesLabel(ceiling)}</dd></div><div><dt>Planned</dt><dd>Not recorded</dd></div><div><dt>Actual</dt><dd>Not recorded</dd></div><div><dt>Unallocated</dt><dd>—</dd></div></dl>
      <p className="panel-note">{today ? `${today} · ${data.timezone}. ` : ''}Remaining weekly time is not calculated until study tracking is connected.</p>
      <a href="#settings">Manage availability</a>
    </>}
  </>
}
