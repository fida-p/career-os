import { useId } from 'react'
import './StudyMinutes.css'

export type EntryActions = { cancel: () => void; saved: (message: string) => void }

export default function StudyMinutes({ value, change, planned, actual }: {
  value: string; change: (value: string) => void; planned?: number; actual?: boolean
}) {
  const id = useId()
  const options = [15, 30, 45, 60]
  if (planned && !options.includes(planned)) {
    options[3] = planned
    options.sort((a, b) => a - b)
  }
  const title = actual ? 'Actual minutes' : 'Estimated minutes'
  return <div className="study-minutes">
    <label htmlFor={id}>{title}</label>
    <span className="minutes-input">
      <input id={id} type="number" inputMode="numeric" min="1" max="1440" step="1" required
        name="minutes" value={value} onChange={e => change(e.target.value)}/>
      <span aria-hidden="true">min</span>
    </span>
    <div role="group" aria-label={title + ' shortcuts'}>
      {options.map(n => <button key={n} className="button" type="button"
        aria-pressed={value === String(n)} aria-label={n + ' minutes'} onClick={() => change(String(n))}>{n}</button>)}
    </div>
  </div>
}
