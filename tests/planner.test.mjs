import test from 'node:test'
import assert from 'node:assert/strict'
import { conflict, dayCapacity, missingPrerequisites, planned, shiftDate, weekCapacity, weekDates } from '../src/planner/model.ts'

const monday = '2026-12-14'
const plan = {
  id: 'first',
  effective_from: monday,
  weekly_capacity_minutes: 180,
  daily_availability: Array.from({ length: 7 }, (_, i) => ({ weekday: i + 1, available_minutes: 60 })),
}
const task = { id: 'original', status: 'scheduled', scheduled_date: monday, estimated_minutes: 45, roadmap_topic_id: 'first' }
const complete = { ...task, id: 'complete', status: 'completed', estimated_minutes: 15 }

test('Planner uses Monday through Sunday, across year and daylight-saving boundaries', () => {
  assert.deepEqual(weekDates('2027-01-03'), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ])
  assert.equal(shiftDate('2026-03-08', 1), '2026-03-09')
  assert.equal(weekDates(monday)[0], monday)
})
test('Weekly budget applies daily effective dates and the lowest applicable cap', () => {
  assert.equal(weekCapacity([], monday), null)
  assert.equal(weekCapacity([{ ...plan, effective_from: '2026-12-20' }], monday), 60)
  const newPlan = { ...plan, effective_from: '2026-12-18', weekly_capacity_minutes: 90 }
  assert.equal(weekCapacity([plan, newPlan], monday), 90)
  assert.equal(dayCapacity([{ ...plan, daily_availability: plan.daily_availability.slice(1) }], monday), null)
})
test('Completed work still consumes planned capacity, deferred and cancelled do not', () => {
  assert.equal(planned([task,complete,{ ...task,status: 'deferred' },{ ...task,status: 'cancelled' }]),60)
  assert.equal(conflict([task,complete],[plan],task,monday),null)
  assert.match(conflict([task,complete],[plan],{ ...task,id:'new' },monday),/Daily/)
  assert.match(conflict([task,complete],[{ ...plan,weekly_capacity_minutes:100 }],
    { ...task, id:'new', scheduled_date:'2026-12-15' },monday),/Weekly/)
  assert.match(conflict([],[],task,monday),/availability/)
  assert.match(conflict([],[plan],{ ...task, deadline:'2026-12-13' },monday),/deadline/)
})
test('A scheduled prerequisite does not unlock a topic or other memberships', () => {
  const edges = ['first','different-version'].map(id => ({ roadmap_topic_id:'next',prerequisite_topic_id:id }))
  assert.deepEqual(missingPrerequisites(edges,[task]).get('next'),['first','different-version'])
  assert.deepEqual(missingPrerequisites(edges,[task,complete]).get('next'),['different-version'])
})
