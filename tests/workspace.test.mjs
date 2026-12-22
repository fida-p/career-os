import test from 'node:test'
import assert from 'node:assert/strict'
import { availability, progress } from '../src/courses/courseData.ts'
import { criteriaMatch, currentNote, resourceHref } from '../src/learning/data.ts'
import { completedTopics } from '../src/planner/model.ts'
import { nextAction, totals } from '../src/today/model.ts'

test('Mapped activity completions satisfy only explicit version memberships', () => {
  const mappings = [
    { activity_id: 'lesson', roadmap_topic_id: 'topic1' },
    { activity_id: 'lesson', roadmap_topic_id: 'topic2' },
    { activity_id: null, roadmap_topic_id: 'general' },
  ]
  const task = { status: 'completed', activity_id: 'lesson', roadmap_topic_id: null }
  const done = completedTopics([task], mappings)
  assert.ok(done.has('topic1') && done.has('topic2') && !done.has('general'))
  assert.ok(!completedTopics([{ ...task, status: 'scheduled' }], mappings).has('topic1'))
})

test('Progress excludes optional activities and duplicates and distinguishes unknown structure', () => {
  const lessons = ['a','b','c','d','e'].map(id => ({ id, required: id !== 'e' }))
  const completed = ['a','b','a','e'].map(activity_id => ({ activity_id }))
  assert.match(progress(lessons, completed, true), /2 of 4 required \(50%\)/)
  assert.match(progress(lessons, completed, false), /unknown/)
  assert.match(progress([], completed, true), /unknown/)
})

test('Unknown, future-verified, expired and unavailable opportunities stay distinct', () => {
  const item = { verification: 'verified', checked_on: '2026-12-15', deadline: '2026-12-18' }
  assert.equal(availability(item, '2026-12-19'), 'expired')
  assert.equal(availability(item, '2026-12-13'), 'unverified')
  assert.equal(availability(item, null), 'unverified')
  assert.equal(availability({ ...item, verification: 'unavailable' }, '2026-12-17'), 'unavailable')
  assert.equal(availability(item, '2026-12-18'), 'verified on 2026-12-15')
})

test('Only usable web links become anchors, altered rubrics do not match', () => {
  for (const url of ['javascript:alert(1)', 'data:,hello', 'https://user:password@example.invalid/']) {
    assert.equal(resourceHref(url), undefined)
  }
  assert.equal(resourceHref('https://example.invalid'), 'https://example.invalid/')
  assert.equal(criteriaMatch({ objective_id: 'x' }, { objective_id: 'x', rubric: 'Changed' }), false)
  assert.equal(currentNote([{ id:'a', previous_id:null }, { id:'b', previous_id:'a' }]).id, 'b')
})

test('Today separates actual time from remaining planned capacity and honors budget changes', () => {
  assert.deepEqual(totals([
    { budget: 60, cap: 120, planned: 30, actual: 20 },
    { budget: 45, cap: 90, planned: 0, actual: 12 },
  ]), { planned: 30, actual: 32, ceiling: 90, remaining: 60 })
  assert.equal(totals([{ budget: null, cap: null, planned: 0, actual: 0 }]).ceiling, null)
  assert.equal(totals([{ budget: 0, cap: 0, planned: 30, actual: 0 }]).remaining, -30)
})

// A synthetic, complete Monday–Sunday snapshot matching read_today.
function todaySnapshot({ budget = 60, cap = 240, dailyPlanned = 30, otherPlanned = 0, actual = 0 } = {}) {
  const today = '2026-12-14'
  return {
    today, timezone: 'UTC', active: 'SQL fundamentals',
    week: Array.from({ length: 7 }, (_, i) => ({
      day: '2026-12-' + (14 + i), budget, cap,
      planned: i === 0 ? dailyPlanned : i === 1 ? otherPlanned : 0,
      actual: i === 0 ? actual : 0,
    })),
    tasks: [{ id: 'task-1', title: 'Practice joins', status: 'scheduled', kind: 'practice',
      estimated_minutes: 30, topic: 'SQL', project: null, deadline: null, overridden: false }],
    reviews: [{ id: 'review-1', title: 'Select queries', due_date: today, corrective: false }],
    courses: [], deadlines: [], recent: [],
  }
}

test('Home routes to scheduled work, then the due review, then setup', () => {
  const data = todaySnapshot()
  assert.equal(nextAction(data).href, '#learn/task/task-1')
  data.tasks[0].status = 'completed'
  assert.equal(nextAction(data).href, '#review/review-1')
  assert.equal(nextAction({ ...data, reviews: [], week: [] }).href, '#settings')
})

test('Today directs the owner to adjust an over-capacity plan rather than start scheduled work', () => {
  for (const [data, expected] of [
    [todaySnapshot({ budget: 20 }), /10 min over today’s limit/],
    [todaySnapshot({ cap: 20 }), /10 min over the weekly limit/],
    [todaySnapshot({ budget: 20, cap: 20 }), /10 min over today’s limit · 10 min over the weekly limit/],
    [todaySnapshot({ otherPlanned: 220 }), /10 min over the weekly limit/],
    [todaySnapshot({ budget: 0, cap: 0 }), /30 min over today’s limit · 30 min over the weekly limit/],
  ]) {
    const snapshot = structuredClone(data)
    const action = nextAction(data)
    assert.equal(action.href, '#plan')
    assert.match(action.description, expected)
    assert.deepEqual(data, snapshot, 'Identifying a conflict never rewrites saved work')
  }
})

test('Today requires complete availability for scheduled work but does not treat zero as unset', () => {
  const data = todaySnapshot()
  data.week[0].budget = null
  assert.equal(nextAction(data).action, 'Check availability')
  data.week[0].budget = 60
  data.week[0].cap = null
  assert.equal(nextAction(data).action, 'Check availability')
  data.week[0].cap = 240
  data.week[0].budget = 0
  assert.equal(nextAction(data).href, '#plan')
  data.week[0].budget = 30
  assert.equal(nextAction(data).href, '#learn/task/task-1')
})

test('Exact limits are eligible; actual logged time is not substituted for planned minutes', () => {
  const data = todaySnapshot({ budget: 30, cap: 30, actual: 90 })
  assert.equal(nextAction(data).href, '#learn/task/task-1')
  // A tighter midweek plan contributes the lowest configured weekly cap.
  data.week[4].cap = 29
  assert.match(nextAction(data).description, /1 min over the weekly limit/)
})

test('A prerequisite override does not override a study capacity limit', () => {
  const data = todaySnapshot({ budget: 20 })
  data.tasks[0].overridden = true
  assert.equal(nextAction(data).href, '#plan')
})

test('Completed tasks do not become recommendations when an earlier plan exceeds capacity', () => {
  const data = todaySnapshot({ budget: 10 })
  data.tasks[0].status = 'completed'
  assert.equal(nextAction(data).href, '#review/review-1')
})
