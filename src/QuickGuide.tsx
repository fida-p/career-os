import { useRef } from 'react'

export default function QuickGuide() {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()
  return <>
    <button className="guide-trigger" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" aria-label="Quick guide">
      <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4.1 2.4c-1 .6-1.5 1.1-1.5 2.2M12 16.5v.1"/>
      </svg><span>Quick guide</span>
    </button>
    <dialog ref={dialog} aria-labelledby="guide-title" className="guide">
      <header><h2 id="guide-title">Your first study session</h2><button className="button" onClick={close}>Close</button></header>
      <ol>
        <li><a onClick={close} href="#settings">Set your study hours</a><p>Select <strong>Use device timezone</strong>, then <strong>Save profile</strong>. Under Study availability, choose New plan, pick a routine or enter your own times, then save.</p></li>
        <li><a onClick={close} href="#plan/new">Plan one task</a><p>On Today, choose Add task. Enter a title and check the date and minutes. Open the optional details to link a roadmap topic for review.</p></li>
        <li><a onClick={close} href="#today">Return to Today</a><p>When you finish studying, choose Log session. Enter the time you spent and what you learned. Tick Complete this task if you’re done.</p></li>
        <li><a onClick={close} href="#review">Review a topic</a><p>After your first session on a linked topic, test what you remember here. Your answer sets the next review date.</p></li>
        <li><a onClick={close} href="#review/assessments">Collect learning evidence</a><p>Record assessment attempts, competency decisions and mistakes from Review. Use Build and Career for project and application history.</p></li>
      </ol>
      <p>Already studied without a plan? <a href="#learn/independent" onClick={close}>Log independent study</a>.</p>
    </dialog>
  </>
}
