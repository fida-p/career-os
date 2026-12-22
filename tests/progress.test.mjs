import test from 'node:test'
import assert from 'node:assert/strict'
import { dateWindow, studyTotals, latest, levels } from '../src/progress/model.ts'

test('date range crosses month and year boundaries without timezone drift', () => {
  assert.deepEqual(dateWindow('2027-01-02',4), ['2026-12-30','2026-12-31','2027-01-01','2027-01-02'])
  assert.equal(dateWindow('2028-03-01',2)[0],'2028-02-29')
})
test('minutes come from records, not task count or fictional estimates', () => {
  const tasks = [
    {scheduled_date:'2026-12-22',estimated_minutes:60,status:'completed'},
    {scheduled_date:'2026-12-22',estimated_minutes:20,status:'cancelled'},
    {scheduled_date:'2026-12-22',estimated_minutes:15,status:'deferred'},
    {scheduled_date:'2026-12-22',estimated_minutes:30,status:'scheduled'}
  ]
  const sessions = [{studied_on:'2026-12-22',minutes:25},{studied_on:'2026-12-22',minutes:15},{studied_on:'2026-12-23',minutes:80}]
  assert.deepEqual(studyTotals(['2026-12-21','2026-12-22'],tasks,sessions),[
    {date:'2026-12-21',planned:0,actual:0},{date:'2026-12-22',planned:90,actual:40}
  ])
})
test('latest evidence reflects corrections and never takes the maximum claimed level', () => {
  const data=[{id:'a',topic:'x',created_at:'2026-12-21',level:5},{id:'c',topic:'x',created_at:'2026-12-22',level:2},{id:'b',topic:'x',created_at:'2026-12-22',level:3},{id:'d',topic:'y',created_at:'2026-12-23',level:5}]
  assert.equal(latest(data,e=>e.topic==='x').level,2)
  assert.equal(latest(data,e=>e.topic==='z'),undefined)
  assert.equal(levels.length,6)
})
