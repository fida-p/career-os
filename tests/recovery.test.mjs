import test from 'node:test'
import assert from 'node:assert/strict'
import {recoverPlan,monthDates,shiftMonth} from '../src/planner/recovery.ts'
const today='2026-12-22'
const plans=[{id:'p',effective_from:'2026-12-01',weekly_capacity_minutes:90,daily_availability:Array.from({length:7},(_,i)=>({weekday:i+1,available_minutes:30}))}]
const task=(id,change={})=>({id,revision:1,title:id,kind:'learning',scheduled_date:'2026-12-21',deadline:null,estimated_minutes:30,status:'deferred',roadmap_topic_id:null,goal_id:null,project:null,activity_id:null,override_reason:null,...change})
test('recovery preserves completed work, allocates deadline first and honors both limits',()=>{
 const rows=[task('early',{deadline:today}),task('late'),task('done',{status:'completed'}),task('third')]
 const result=recoverPlan(rows,plans,today,5,()=>false)
 assert.deepEqual(result.moves.map(m=>[m.id,m.date]),[['early',today],['late','2026-12-23']])
 assert.equal(result.unplaced.length,1)
 assert.equal(rows[0].status,'deferred')
})
test('blocked and expired tasks remain unresolved',()=>{
 const result=recoverPlan([task('blocked'),task('expired',{deadline:'2026-12-20'})],plans,today,7,t=>t.id==='blocked')
 assert.equal(result.moves.length,0);assert.equal(result.unplaced.length,2)
})
test('calendar crosses year and month boundaries without changing timezone',()=>{
 assert.equal(shiftMonth('2026-12-31',1),'2027-01-01')
 assert.equal(monthDates('2026-12-31').length,42)
 assert.equal(monthDates('2026-12-31')[0],'2026-11-30')
})
