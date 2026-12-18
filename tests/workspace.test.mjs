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

test('Home routes to scheduled work, then the due review, then setup', () => {
  const data = { tasks: [{ id:1, status:'scheduled' }], reviews: [{ id:2 }], week: [] }
  assert.equal(nextAction(data).href, '#learn/task/1')
  data.tasks[0].status = 'completed'
  assert.equal(nextAction(data).href, '#review/2')
  assert.equal(nextAction({ ...data, reviews: [] }).href, '#settings')
})
