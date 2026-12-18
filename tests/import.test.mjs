import assert from 'node:assert/strict'
import { test } from 'node:test'
import sample from '../examples/roadmap-import-v1.example.json' with { type: 'json' }
import { allTopics, changedCriteria, validateImport } from '../src/roadmaps/import.ts'
import { importRoadmap, loadLibrary, loadVersion } from '../src/roadmaps/library.ts'

const id = crypto.randomUUID()
const topic = crypto.randomUUID()
const objective = crypto.randomUUID()
const catalog = { latest: new Map([[id, 2]]), topics: new Set([topic]), objectiveTopics: new Map([[objective, topic]]) }
const check = doc => validateImport(JSON.stringify(doc), catalog)
function issues(change, pattern) {
  const doc = structuredClone(sample)
  change(doc, ...allTopics(doc))
  const result = check(doc)
  assert.equal(result.doc, undefined)
  assert.match(result.errors.join(' '), pattern)
}

test('the v1 fixture and a 24-week curriculum preserve content and order', () => {
  assert.deepEqual(check(sample).doc, sample)
  const doc = structuredClone(sample)
  const phase = doc.stages[0].phases[0]
  phase.modules = Array.from({ length: 24 }, (_, index) => {
    const module = structuredClone(phase.modules[0])
    module.title = 'Week ' + (index + 1)
    for (const t of module.topics) {
      t.key += index
      t.prerequisites = t.prerequisites.map(k => k + index)
      t.objectives[0].key += index
    }
    return module
  })
  assert.deepEqual(check(doc).doc, doc)
  assert.equal(allTopics(doc).length, 48)
})

test('JSON syntax, nested duplicate fields, escaped names, UTF-8 size and surrogate validation', () => {
  assert.match(validateImport('{', catalog).errors[0], /Invalid JSON/)
  assert.match(validateImport('{"a":{"a":1,"\\u0061":2}}', catalog).errors[0], /Duplicate JSON/)
  assert.match(validateImport('😀'.repeat(131073), catalog).errors[0], /512 KiB/)
  issues(d => { d.roadmap.title = '\ud800' }, /Unicode/)
  issues(d => { d.roadmap.title = 'a\0' }, /NUL/)
  const doc = structuredClone(sample)
  doc.roadmap.title = '😀'.repeat(200)
  assert.deepEqual(check(doc).doc, doc)
})

test('schema constraints reject undeclared fields, invalid types, ranges and missing paired fields', () => {
  issues(d => { d.schema_version = 2 }, /version 1/)
  issues(d => { d.request_id = 'bad' }, /UUID v4/)
  issues(d => { d.roadmap.title = '\t ' }, /nonblank/)
  issues(d => { d.roadmap.existing_roadmap_id = id }, /requires/)
  issues(d => { d.roadmap.expected_latest_version = 2 }, /requires/)
  issues(d => { d.stages = [] }, /1–20/)
  issues(d => { d.user_id = id }, /Unknown field/)
  issues(d => { d.constructor = null }, /Unknown field/)
  issues((_, t) => { t.priority = 0 }, /1–5/)
  issues((_, t) => { t.estimated_minutes = '5' }, /integer/)
  issues((_, t) => { t.difficulty = 'bad' }, /beginner/)
  issues((_, t) => { t.objectives[0].target_level = 2.5 }, /integer/)
  issues((_, t) => { delete t.objectives[0].description }, /description/)
  issues((_, t) => { t.objectives[0].rubric = null }, /string/)
})

test('aggregate bounds are checked across valid groups', () => {
  issues(doc => { doc.stages[0].phases = Array(30).fill({
    title: 'A', modules: Array(7).fill(doc.stages[0].phases[0].modules[0]),
  }) }, /200 modules/)
})

test('logical keys and graph references are validated across the entire curriculum', () => {
  issues((_, a, b) => { a.objectives[0].key = b.key }, /Duplicate curriculum/)
  issues((_, a, b) => { b.prerequisites.push(a.key) }, /Duplicate prerequisite/)
  issues((_, a) => { a.prerequisites.push('unknown') }, /Missing prerequisite/)
  issues((_, a) => { a.prerequisites.push(a.key) }, /cannot require itself/)
  issues((_, a, b) => { a.prerequisites.push(b.key) }, /cycle/)
})

test('validate owned, unique, correctly paired identities and explicit append preconditions', () => {
  issues((_, a) => { a.existing_topic_id = id }, /topic mapping/)
  issues((_, a, b) => { a.existing_topic_id = b.existing_topic_id = topic }, /topic mapping/)
  issues((_, a) => { a.objectives[0].existing_objective_id = objective }, /objective mapping/)
  issues((_, a) => { a.existing_topic_id = topic; a.objectives[0].existing_objective_id = id }, /objective mapping/)
  issues(d => { d.roadmap = { title: 'X', existing_roadmap_id: id, expected_latest_version: 3 } }, /expected version/)
  const doc = structuredClone(sample)
  doc.roadmap = { title: 'X', existing_roadmap_id: id, expected_latest_version: 2 }
  const [t] = allTopics(doc)
  t.existing_topic_id = topic
  t.objectives[0].existing_objective_id = objective
  assert.deepEqual(check(doc).doc, doc)
  assert.equal(check(doc).replayOnly, false)
  doc.roadmap.expected_latest_version = 1
  assert.equal(check(doc).replayOnly, true)
})

test('criterion changes include removals and zero as a target level', () => {
  const before = allTopics(sample)[0].objectives[0]
  assert.deepEqual(changedCriteria(before, { ...before }), [])
  assert.deepEqual(changedCriteria(before, { title: 'A', description: 'B', target_level: 0 }),
    ['title', 'description', 'rubric', 'target_level'])
})

test('RPC response loss keeps the same payload and request, rejects denied or incomplete responses', async () => {
  const requests = []
  const client = { rpc(name, args) {
    assert.equal(name, 'import_roadmap')
    requests.push(args)
    if (requests.length === 1) return { data: null }
    return { data: { replayed: true, version_number: 1, roadmap_id: id, version_id: crypto.randomUUID() } }
  } }
  await assert.rejects(importRoadmap(client, sample), /unconfirmed/)
  assert.equal((await importRoadmap(client, sample)).replayed, true)
  assert.deepEqual(requests, [{ p_document: sample }, { p_document: sample }])
  await assert.rejects(importRoadmap({ rpc: () => ({ error: { code: '42501' } }) }, sample), /Owner/)
})

test('scoped reads survive small page limits and reconstruct stable mappings and prerequisites', async () => {
  const data = {
    roadmaps: [{ id, title: 'Roadmap' }],
    roadmap_versions: [{ id: 'v', roadmap_id: id, version_number: 1, title: 'Snapshot' }],
    topics: [{ id: topic }, { id: 'other' }],
    learning_objectives: [{ id: objective, topic_id: topic }],
    roadmap_enrollments: [],
    roadmap_stages: [{ id: 's', title: 'Stage' }],
    roadmap_phases: [{ id: 'p', stage_id: 's', title: 'Phase' }],
    roadmap_modules: [{ id: 'm', phase_id: 'p', title: 'Module' }],
    roadmap_topics: [
      { id: 'a', module_id: 'm', topic_id: 'other', position: 2 },
      { id: 'b', module_id: 'm', topic_id: topic, position: 1 },
    ],
    roadmap_objectives: [{ id: 'o', objective_id: objective, roadmap_topic_id: 'b', target_level: 0, rubric: null }],
    topic_prerequisites: [{ roadmap_topic_id: 'a', prerequisite_topic_id: 'b' }],
  }
  const context = { userId: 'owner', client: { from(table) {
    const filters = {}
    return {
      select() { return this }, order() { return this },
      eq(key, value) { filters[key] = value; return this },
      range(start) {
        assert.equal(filters.user_id, 'owner')
        if (['roadmap_topics', 'topic_prerequisites'].includes(table)) assert.equal(filters.version_id, 'v')
        return { abortSignal: () => ({ data: data[table].slice(start, start + 1), count: data[table].length }) }
      },
    }
  } } }
  const signal = new AbortController().signal
  const library = await loadLibrary(context, signal)
  assert.equal(library.catalog.topics.size, 2)
  assert.equal(library.catalog.objectiveTopics.get(objective), topic)
  const saved = await loadVersion(context, library.versions[0], signal)
  const [a, b] = allTopics(saved)
  assert.deepEqual(b.prerequisites, [a.key])
  assert.equal(a.existing_topic_id, topic)
  assert.equal(a.objectives[0].existing_objective_id, objective)
  assert.equal(a.objectives[0].target_level, 0)
  assert.equal(a.objectives[0].rubric, undefined)
})

test('lifecycle actions compare expected enrollment and primary version before changing status', async () => {
  const { changeStatus, lifecycle } = await import('../src/roadmaps/library.ts')
  const version = { id, status: 'published' }
  const active = crypto.randomUUID()
  const library = { enrollments: [{ version_id: active, status: 'active' }] }
  const client = { rpc(name, args) {
    assert.equal(name, 'set_roadmap_status')
    assert.deepEqual(args, { p_version: id, p_status: 'active', p_expected: null, p_active: active })
    return { data: crypto.randomUUID() }
  } }
  assert.deepEqual(lifecycle(library, version).choices, ['active', 'archived'])
  assert.equal(await changeStatus(client, library, version, 'active'), null)
  const stale = { rpc: () => ({ error: { code: '40001' } }) }
  assert.match(await changeStatus(stale, library, version, 'active'), /changed/)
  library.enrollments.push({ version_id: id, status: 'completed' })
  assert.deepEqual(lifecycle(library, version).choices, ['archived'])
  assert.match(await changeStatus(client, library, version, 'active'), /available status/)
  library.enrollments[1].status = 'archived'
  assert.deepEqual(lifecycle(library, version).choices, ['paused'])
})
