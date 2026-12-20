import assert from 'node:assert/strict'
import test from 'node:test'
import { noteOfDay, studyTips, techNotes } from '../src/today/notes.ts'

test('every question has one selectable answer, an explanation and an exercise', () => {
  assert.equal(new Set(techNotes.map(note => note.title)).size, techNotes.length)
  for (const note of techNotes) {
    assert.equal(new Set(note.choices).size, 3)
    assert.ok(note.choices.includes(note.answer))
    assert.ok(note.example && note.question && note.why && note.tryIt)
  }
  for (const tip of studyTips) assert.ok(tip.title && tip.method && tip.exercise && tip.check)
})

test('the upcoming task selects related questions independently of the daily tip', () => {
  for (const date of ['2026-03-08', '2026-03-09', '2026-03-10']) {
    const join = noteOfDay(date, 'Join tables in PostgreSQL')
    const git = noteOfDay(date, 'Review GIT staging')
    assert.equal(techNotes[join.tech].subject, 'SQL')
    assert.equal(techNotes[git.tech].subject, 'Git')
    assert.equal(join.study, git.study)
  }
})

test('unmatched tasks cycle through both collections across calendar days', () => {
  const rotation = length => Array.from({ length }, (_, i) =>
    noteOfDay(new Date(Date.UTC(2026, 9, 28 + i)).toISOString().slice(0, 10), 'Independent practice'))
  assert.equal(new Set(rotation(techNotes.length).map(item => item.tech)).size, techNotes.length)
  assert.equal(new Set(rotation(studyTips.length).map(item => item.study)).size, studyTips.length)
  assert.deepEqual(noteOfDay(undefined, ''), { tech: 0, study: 0 })
  assert.deepEqual(noteOfDay('invalid', ''), { tech: 0, study: 0 })
})
