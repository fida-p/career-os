import { useState } from 'react'
import { noteOfDay, studyTips, techNotes, type TechNote } from './notes'
import './FieldNotes.css'

function Question({ note }: { note: TechNote }) {
  const [choice, setChoice] = useState<string>()
  return <>
    <p>{note.example}</p>
    <fieldset>
      <legend>{note.question}</legend>
      <div className="note-options">
        {note.choices.map(option => <button key={option} type="button"
          aria-pressed={choice === option} onClick={() => setChoice(option)}>{option}</button>)}
      </div>
    </fieldset>
    <div role="status">
      {choice && <div className="note-feedback">
        <p><strong>{choice === note.answer ? 'Correct.' : 'Answer — ' + note.answer + '.'}</strong> {note.why}</p>
        <p><strong>Try it</strong> {note.tryIt}</p>
      </div>}
    </div>
  </>
}

export default function FieldNotes({ date, task }: { date?: string; task?: string }) {
  const [mode, setMode] = useState<'tech' | 'study'>('tech')
  const [position, setPosition] = useState(() => noteOfDay(date, task ?? ''))
  const tech = mode === 'tech'
  const index = position[mode]
  const count = tech ? techNotes.length : studyTips.length
  const note = techNotes[position.tech]
  const tip = studyTips[position.study]
  function move(step: number) {
    setPosition(current => ({ ...current, [mode]: (current[mode] + step + count) % count }))
  }
  return <section className="field-notes" aria-label="Field notes">
    <header>
      <div className="note-switch">
        <button aria-pressed={tech} onClick={() => setMode('tech')}>Tech notes</button>
        <button aria-pressed={!tech} onClick={() => setMode('study')}>Study tips</button>
      </div>
      <div className="note-turn">
        <button onClick={() => move(-1)} aria-label="Previous note">←</button>
        <button onClick={() => move(1)} aria-label="Next note">→</button>
      </div>
    </header>
    <div aria-live="polite" aria-atomic="true">
      <div className="note-topic">
        <svg aria-hidden="true" width="12" height="16" viewBox="0 0 12 16" fill="currentColor"><path d="M1 1h10v14l-5-3.5L1 15Z"/></svg>
        {tech ? note.subject : 'Study practice'}
        <span>{index + 1} / {count}</span>
      </div>
      <h2>{tech ? note.title : tip.title}</h2>
    </div>
    {tech ? <Question key={index} note={note}/> : <>
      <p>{tip.method}</p>
      <div className="note-feedback">
        <p><strong>Try it</strong> {tip.exercise}</p>
        <p><strong>Check yourself</strong> {tip.check}</p>
      </div>
    </>}
  </section>
}
