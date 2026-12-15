import { useState } from 'react'
import { label, type Context, type Records, type Review } from './data'
import { useLearning, useSave } from './useLearning'
import './Learning.css'

function ReviewForm({ context, data, item, reload }: {
  context: Context; data: Records; item: Review; reload: (message: string) => void
}) {
  const [override, setOverride] = useState(false)
  const { busy, error, save } = useSave(context, 'record_review', () => reload(override ? 'Due date updated.' : 'Review recorded.'))
  const history = data.attempts.filter(a => a.review_id === item.id)
  const topic = data.catalog.find(t => t.id === item.roadmap_topic_id)
  return <section className="settings-panel">
    <div className="settings-heading">
      <h2>{topic?.title}</h2>
      <a href={`#learn/topic/${item.roadmap_topic_id}`}>Open notebook</a>
    </div>
    <p className="muted">{label(data.published.get(topic?.version_id ?? ''))} · Learned {item.learned_on}</p>
    <p>Next review · {item.due_date}</p>
    {item.corrective && <p className="settings-success">Corrective practice due. Revisit the gap and try again without hints.</p>}
    {!data.today ? <p><a href="#settings">Set your timezone</a> to record reviews.</p> : <>
      <form className="settings-form" aria-busy={busy} onSubmit={e => {
        const form = new FormData(e.currentTarget)
        const text = (field: string) => String(form.get(field) ?? '').trim() || null
        void save(e, {
          p_review: item.id, p_revision: item.revision, p_rating: override ? 'override' : text('rating'),
          p_date: text('date'), p_reflection: text('reflection'), p_override_date: text('newDate'), p_reason: text('reason'),
        })
      }}>
        <fieldset disabled={busy}>
          <label className="settings-checkbox"><input type="checkbox" checked={override} onChange={e => setOverride(e.target.checked)}/>Change due date without a review</label>
          {override ? <div className="learning-grid" key="override">
            <label>New due date<input type="date" name="newDate" required min={data.today} max="9999-12-31"/></label>
            <label>Reason<input name="reason" required maxLength={500}/></label>
          </div> : <div key="attempt">
            <p>Recall the key idea or solve a problem before checking your notes.</p>
            <div className="learning-grid">
              <label>Review date<input type="date" name="date" required defaultValue={data.today} min={item.last_reviewed_on ?? item.learned_on} max={data.today}/></label>
              <label>Recall<select name="rating" defaultValue="" required>
                <option value="" disabled>Choose a result</option>
                <option value="strong">Strong · unaided</option>
                <option value="partial">Partial · needed hints</option>
                <option value="failed">Failed · revisit</option>
              </select></label>
            </div>
            <label>Attempt, hints and gaps<textarea name="reflection" rows={3} maxLength={4000}/></label>
          </div>}
          <div className="settings-actions">
            <button className="button primary">{busy ? 'Saving…' : override ? 'Change due date' : 'Record review'}</button>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
      <details>
        <summary>How dates are calculated</summary>
        <p className="muted">Strong recall adds 1, 2, 4, 7, 16, 30, 30 and then 90 days to the actual review date. Partial recall halves the current interval, rounded down to at least a day. A failed attempt moves back one step for a next-day retry. A manual date change keeps your step.</p>
      </details>
    </>}
    <h3>History</h3>
    {!history.length && <p className="muted">No attempts or date changes recorded.</p>}
    {history.map(a => <div className="learning-entry" key={a.id}>
      <strong>{a.reviewed_on ?? new Date(a.created_at).toLocaleDateString()} · {a.rating}</strong>
      {a.reflection && <p className="learning-text">{a.reflection}</p>}
      {a.override_reason && <p>{a.override_reason}</p>}
      <p className="muted">Scheduled for {a.next_due}</p>
    </div>)}
  </section>
}

function Queue({ data }: { data: Records }) {
  return <>
    {data.today ? <p className="muted">Local date · {data.today}</p> : <p><a href="#settings">Set your timezone</a> to see what is due.</p>}
    {(data.today ? [true,false] : [false]).map(due => {
      const group = data.items.filter(i => (!!data.today && i.due_date <= data.today) === due)
      return <section className="settings-panel" key={String(due)}>
        <h2>{!data.today ? 'All reviews' : due ? 'Due now' : 'Upcoming'} · {group.length}</h2>
        {!group.length && <p className="muted">{!data.items.length && due ? 'Log a session against a topic to start its reviews.' : 'No reviews here.'}</p>}
        <ul className="goals-list">{group.map(i => {
          const topic = data.catalog.find(t => t.id === i.roadmap_topic_id)
          return <li key={i.id}>
            <div>
              <a href={`#review/${i.id}`}>{topic?.title ?? 'Review topic'}</a>
              <p className="muted">{label(data.published.get(i.version_id))}{i.corrective && ' · Corrective practice'}</p>
            </div>
            <time dateTime={i.due_date}>{i.due_date}</time>
          </li>
        })}</ul>
      </section>
    })}
  </>
}

export default function ReviewPage(context: Context) {
  const { data, message, reload } = useLearning(context)
  const id = context.route.split('/')[1]
  const item = data?.items.find(i => i.id === id)
  return <div className="learning">
    {id && <a href="#review">All reviews</a>}
    {message && <p role="status" className="settings-success">{message}</p>}
    {data === undefined ? <p role="status">Loading reviews…</p> : !data ? <div>
      <p role="alert">Could not load reviews. Check your connection and sign-in.</p>
      <button className="button" onClick={() => reload()}>Retry</button>
    </div> : item ? <ReviewForm key={item.id} context={context} data={data} item={item} reload={reload}/> :
      id ? <p role="alert">Review unavailable.</p> : <Queue data={data}/>}
  </div>
}
