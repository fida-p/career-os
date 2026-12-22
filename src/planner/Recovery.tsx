import {useState} from 'react'
import type {Scheduler} from './data'
import type {CapacityContext} from '../capacityData'
import {recoverPlan} from './recovery'
export default function Recovery({data,today,client,reload}:{data:Scheduler;today:string;client:CapacityContext['client'];reload:()=>void}) {
  const [days,setDays]=useState(14)
  const [shown,setShown]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const proposal=recoverPlan(data.tasks,data.plans,today,days,t=>{
    const ids=[t.roadmap_topic_id,...data.mappings.filter(m=>t.activity_id&&m.activity_id===t.activity_id).map(m=>m.roadmap_topic_id)]
    return ids.some(id=>id&&data.missing.has(id))
  })
  async function apply(){
    if(!window.confirm('Apply these '+proposal.moves.length+' schedule changes? Completed tasks and recorded study time will not change.')) return
    setBusy(true);setError('')
    try{
      const {data:count,error:failure}=await client.rpc('apply_schedule_recovery',{p_moves:proposal.moves.map(m=>({id:m.id,revision:m.revision,date:m.date}))})
      if(failure||count!==proposal.moves.length) throw Error('The proposal was not confirmed. Reload the planner before retrying; no partial batch can be saved.')
      reload()
    }catch(e){setError(e instanceof Error?e.message:'Could not confirm recovery.');setBusy(false)}
  }
  return <section className="settings-panel">
    <div className="settings-heading"><div><h2>Recover the schedule</h2><p className="muted">Find slots for missed, deferred or over-capacity tasks without increasing your budget.</p></div><button className="button" onClick={()=>setShown(v=>!v)} aria-expanded={shown}>{shown?'Hide preview':'Preview recovery'}</button></div>
    {shown&&<div><label>Recovery window <select value={days} disabled={busy} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label>
      <p className="muted">Through {proposal.end}. Deadline-first, then activity type; original task durations and all completed records are preserved.</p>
      <p>{proposal.moves.length} proposed changes · {proposal.unplaced.length} unresolved</p>
      {proposal.moves.length>0&&<ul className="goals-list">{proposal.moves.map(m=><li key={m.id}><div><h3>{m.title}</h3><p>{m.from} → {m.date} · {m.minutes} min</p></div></li>)}</ul>}
      {proposal.unplaced.map(({task,reason})=><p key={task.id}><strong>{task.title}</strong>: {reason} <a href={'#plan/'+task.id}>Review task</a></p>)}
      {error&&<p role="alert">{error}</p>}
      {proposal.moves.length>0&&<button className="button primary" disabled={busy} onClick={()=>void apply()}>{busy?'Applying…':'Approve all proposed changes'}</button>}
      {!proposal.moves.length&&!proposal.unplaced.length&&<p role="status">No recovery changes needed in this window.</p>}
    </div>}
  </section>
}
