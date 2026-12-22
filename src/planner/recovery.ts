import { conflict, dayCapacity, planned, shiftDate, weekCapacity, weekDates, type Task } from './model.ts'
import type { CapacityPlan } from '../capacityData.ts'

export type Move = { id: string; revision: number; date: string; from: string; title: string; minutes: number }
export type Unplaced = { task: Task; reason: string }
const priority = ['academic','interview','revision','assessment','career','project','practice','learning','course','other']
export function recoverPlan(tasks: Task[], plans: CapacityPlan[], today: string, horizon: number, blocked: (task: Task) => boolean) {
  const end=shiftDate(today,Math.max(1,Math.min(30,horizon))-1)
  const working=tasks.map(t=>({...t}))
  const moves: Move[]=[]
  const unplaced: Unplaced[]=[]
  const compare=(a: Task,b: Task)=>(a.deadline??'9999-12-31').localeCompare(b.deadline??'9999-12-31') ||
    priority.indexOf(a.kind)-priority.indexOf(b.kind) || a.scheduled_date.localeCompare(b.scheduled_date) || a.id.localeCompare(b.id)
  const candidates=working.filter(t=>t.status==='deferred'||(t.status==='scheduled'&&t.scheduled_date<=end)).sort(compare)
  function overloaded(t: Task) {
    if(t.scheduled_date<today || t.status==='deferred') return true
    const daily=dayCapacity(plans,t.scheduled_date),weekly=weekCapacity(plans,t.scheduled_date)
    const week=weekDates(t.scheduled_date)
    return daily===null||weekly===null||planned(working.filter(x=>x.scheduled_date===t.scheduled_date))>daily||
      planned(working.filter(x=>week.includes(x.scheduled_date)))>weekly
  }
  // Preserve feasible future work; recovering tasks never consumes completed time twice.
  for(const t of candidates) {
    if(!overloaded(t)) continue
    if(moves.length>=100){unplaced.push({task:t,reason:'Limit of 100 changes per approval. Preview again after saving.'});continue}
    if(blocked(t)&&!t.override_reason){unplaced.push({task:t,reason:'Prerequisite is incomplete. Review or override it manually.'});continue}
    const from=t.scheduled_date
    let target: string|null=null
    for(let d=today;d<=end;d=shiftDate(d,1)) {
      if(d===from&&t.status==='scheduled') continue
      if(t.deadline&&d>t.deadline) break
      if(!conflict(working,plans,{...t,scheduled_date:d,status:'scheduled'},today)){target=d;break}
    }
    if(!target){unplaced.push({task:t,reason:t.deadline&&t.deadline<today?'Deadline has passed. Review the task manually.':'No feasible slot before the deadline in the selected window.'});continue}
    moves.push({id:t.id,revision:t.revision,date:target,from,title:t.title,minutes:t.estimated_minutes})
    t.scheduled_date=target
    t.status='scheduled'
  }
  return {moves,unplaced,end}
}
export function monthDates(date: string) {
  const first=date.slice(0,7)+'-01'
  const start=weekDates(first)[0]
  return Array.from({length:42},(_,i)=>shiftDate(start,i))
}
export function shiftMonth(date: string, offset: number) {
  const value=new Date(date.slice(0,7)+'-01T00:00:00Z')
  value.setUTCMonth(value.getUTCMonth()+offset)
  return value.toISOString().slice(0,10)
}
