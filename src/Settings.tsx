import Backup from './backup/Backup'
import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadSettings, saveGoal, saveProfile, type Profile, type Goal, type GoalKind, type GoalStatus } from './profileData'
import './Settings.css'
import { CapacitySettings } from './Capacity'

type Context = { client: SupabaseClient; userId: string }
type Loaded = Awaited<ReturnType<typeof loadSettings>>
const kinds: GoalKind[] = ['learning', 'career']
const statuses: GoalStatus[] = ['active', 'paused', 'completed', 'archived']
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function ProfileForm({ client, userId, profile, onTimezoneSaved }: Context & { profile: Profile; onTimezoneSaved: (zone: string | null) => void }) {
  const [name, setName] = useState(profile.display_name ?? '')
  const [timezone, setTimezone] = useState(profile.timezone ?? '')
  const [stage, setStage] = useState(profile.career_stage ?? '')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const zone = timezone.trim()
    if (zone) {
      try { new Intl.DateTimeFormat('en', { timeZone: zone }) }
      catch { setFeedback({ error: true, text: 'Enter a valid timezone, such as Asia/Kolkata.' }); return }
    }
    setBusy(true); setFeedback(null)
    try {
      const saved = await saveProfile(client, userId, { display_name: name.trim() || null, timezone: zone || null, career_stage: stage.trim() || null })
      setName(saved.display_name ?? ''); setTimezone(saved.timezone ?? ''); setStage(saved.career_stage ?? '')
      onTimezoneSaved(saved.timezone)
      setFeedback({ error: false, text: 'Profile saved.' })
    } catch { setFeedback({ error: true, text: 'Profile could not be saved. Check your connection and values, then retry.' }) }
    finally { setBusy(false) }
  }
  return <section className="settings-panel" aria-labelledby="profile-heading">
    <h2 id="profile-heading">Personal profile</h2>
    <p className="muted">Your details are private. You can edit them whenever your circumstances change.</p>
    <form className="settings-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy}>
        <label htmlFor="profile-name">Display name <span className="muted">(optional)</span></label>
        <input id="profile-name" autoComplete="name" maxLength={120} value={name} onChange={e => setName(e.target.value)}/>
        <label htmlFor="profile-stage">Career stage <span className="muted">(optional)</span></label>
        <input id="profile-stage" maxLength={120} placeholder="e.g. Student, early-career professional" value={stage} onChange={e => setStage(e.target.value)}/>
        <label htmlFor="profile-zone">Timezone <span className="muted">(optional)</span></label>
        <div className="settings-inline"><input id="profile-zone" placeholder="Asia/Kolkata" value={timezone} onChange={e => setTimezone(e.target.value)}/><button type="button" className="button" onClick={() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)}>Use device timezone</button></div>
        <p className="muted">Today, the planner and reviews use this timezone.</p>
        <div className="settings-actions"><button className="button primary" type="submit">{busy ? 'Saving…' : 'Save profile'}</button></div>
      </fieldset>
      {feedback && <p className={feedback.error ? 'auth-error' : 'settings-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    </form>
  </section>
}

function GoalForm({ client, userId, goal, onSaved, onCancel }: Context & { goal?: Goal; onSaved: (goal: Goal) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? 'learning')
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [date, setDate] = useState(goal?.target_date ?? '')
  const [status, setStatus] = useState<GoalStatus>(goal?.status ?? 'active')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!title.trim()) { setError('Enter a goal title.'); return }
    setBusy(true); setError('')
    try {
      const saved = await saveGoal(client, userId, { kind, title: title.trim(), description: description.trim() || null, target_date: date || null, status }, goal?.id)
      onSaved(saved)
    } catch { setError('Goal could not be saved. Check your connection and retry.'); setBusy(false) }
  }
  return <form className="settings-form goal-form" onSubmit={submit} aria-busy={busy}>
    <h3>{goal ? 'Edit goal' : 'New goal'}</h3>
    <fieldset disabled={busy}>
      <label htmlFor="goal-title">Goal title</label><input id="goal-title" required maxLength={200} value={title} onChange={e => setTitle(e.target.value)}/>
      <label htmlFor="goal-kind">Goal type</label><select id="goal-kind" value={kind} onChange={e => setKind(e.target.value as GoalKind)}>{kinds.map(k => <option key={k} value={k}>{label(k)}</option>)}</select>
      <label htmlFor="goal-description">Description <span className="muted">(optional)</span></label><textarea id="goal-description" rows={3} value={description} onChange={e => setDescription(e.target.value)}/>
      <label htmlFor="goal-date">Target date <span className="muted">(optional)</span></label><input id="goal-date" type="date" value={date} onChange={e => setDate(e.target.value)}/>
      <label htmlFor="goal-status">Status</label><select id="goal-status" value={status} onChange={e => setStatus(e.target.value as GoalStatus)}>{statuses.map(s => <option key={s} value={s}>{label(s)}</option>)}</select>
      <div className="settings-actions"><button type="submit" className="button primary">{busy ? 'Saving…' : 'Save goal'}</button><button type="button" className="button" onClick={onCancel}>Cancel</button></div>
    </fieldset>
    {error && <p role="alert" className="auth-error">{error}</p>}
  </form>
}

function Goals({ client, userId, initial }: Context & { initial: Goal[] }) {
  const [goals, setGoals] = useState(initial)
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [feedback, setFeedback] = useState('')
  const visible = goals.filter(g => showArchived || g.status !== 'archived')
  function saved(goal: Goal) {
    setGoals(old => old.some(g => g.id === goal.id) ? old.map(g => g.id === goal.id ? goal : g) : [goal, ...old])
    setEditing(null); setFeedback('Goal saved.')
  }
  return <section className="settings-panel" aria-labelledby="goals-heading">
    <div className="settings-heading"><h2 id="goals-heading">Learning and career goals</h2><button className="button" disabled={editing !== null} onClick={() => { setEditing('new'); setFeedback('') }}>Add goal</button></div>
    <p className="muted">Define what you want to work toward. Goals do not verify competency or create scheduled tasks automatically.</p>
    <label className="settings-checkbox"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)}/> Show archived goals</label>
    {visible.length ? <ul className="goals-list">{visible.map(goal => <li key={goal.id}><div><p className="goal-meta">{label(goal.kind)} · {label(goal.status)}</p><h3>{goal.title}</h3>{goal.description && <p>{goal.description}</p>}{goal.target_date && <p className="muted">Target: <time dateTime={goal.target_date}>{goal.target_date}</time></p>}</div><button className="button" disabled={editing !== null} onClick={() => { setEditing(goal); setFeedback('') }} aria-label={`Edit ${goal.title}`}>Edit</button></li>)}</ul> : <p className="settings-empty">No {showArchived ? '' : 'non-archived '}goals recorded.</p>}
    {editing && <GoalForm key={editing === 'new' ? 'new' : editing.id} client={client} userId={userId} goal={editing === 'new' ? undefined : editing} onSaved={saved} onCancel={() => setEditing(null)}/>}
    {feedback && <p className="settings-success" role="status">{feedback}</p>}
  </section>
}

export default function Settings({ client, userId }: Context) {
  const [recoveryStarted, setRecoveryStarted] = useState(false)
  const [savedZone, setSavedZone] = useState<string | null | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState<{ attempt: number; value: Loaded | null } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    void loadSettings(client, userId, controller.signal).then(value => {
      if (active) setData({ attempt, value })
    }).catch(() => { if (active) setData({ attempt, value: null }) })
    return () => { active = false; controller.abort() }
  }, [client, userId, attempt])
  const current = data?.attempt === attempt ? data : null
  return <main id="settings" tabIndex={-1} className="content settings-content">
    <header className="page-heading"><div><h1>Settings</h1><p>Set up your personal learning workspace.</p></div></header>
    {!current ? <p role="status">Loading your settings…</p> : !current.value ? <section className="settings-panel"><p role="alert">Could not load your settings. Check your connection and retry.</p><button className="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></section> : <div className="settings-grid">
      {!recoveryStarted && <>
        <ProfileForm client={client} userId={userId} profile={current.value.profile} onTimezoneSaved={setSavedZone}/>
        <Goals client={client} userId={userId} initial={current.value.goals}/>
        <CapacitySettings key={savedZone === undefined ? current.value.profile.timezone ?? "" : savedZone ?? ""} client={client} userId={userId}/>
        <section className="settings-panel"><h2>Learning expenses</h2><a href="#learn/courses/subscriptions">Manage subscriptions</a></section>
      </>}
      <Backup client={client} userId={userId} onRestoreStart={() => setRecoveryStarted(true)}/></div>}
  </main>
}
