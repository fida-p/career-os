import schema from '../../schemas/roadmap-import-v1.schema.json' with { type: 'json' }

export type Heading = { title: string; description?: string }
export type Objective = Heading & {
  key: string; description: string; existing_objective_id?: string; rubric?: string; target_level?: number
}
export type Topic = Heading & {
  key: string; existing_topic_id?: string; difficulty?: string; estimated_minutes?: number
  priority?: number; target_level?: number; prerequisites: string[]; objectives: Objective[]
}
export type Module = Heading & { topics: Topic[] }
export type Phase = Heading & { modules: Module[] }
export type Stage = Heading & { phases: Phase[] }
export type Curriculum = {
  roadmap: Heading & { existing_roadmap_id?: string; expected_latest_version?: number }
  stages: Stage[]
}
export type ImportDocument = Curriculum & { schema_version: 1; request_id: string }
export type Catalog = {
  latest: Map<string, number>
  topics: Set<string>
  objectiveTopics: Map<string, string>
}
export const maxBytes = 512 * 1024

// Only the rules in the checked-in v1 contract are supported. No supplied schemas.
type Rule = {
  $ref?: string; type?: string; const?: number; minimum?: number; maximum?: number
  minLength?: number; maxLength?: number; pattern?: string; enum?: string[]
  minItems?: number; maxItems?: number; items?: Rule; uniqueItems?: boolean
  properties?: Record<string, Rule>; required?: string[]; dependentRequired?: Record<string, string[]>
}
const definitions: Record<string, Rule> = schema.$defs
function checkShape(value: unknown, rule: Rule, path: string, errors: string[]) {
  if (errors.length >= 20) return
  if (rule.$ref) rule = definitions[rule.$ref.slice('#/$defs/'.length)]
  const fail = (why: string) => { errors.push(`${path} — ${why}`) }
  if (rule.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of rule.required ?? []) {
      if (!Object.hasOwn(value, key)) fail(`Missing field “${key}”.`)
    }
    for (const [key, others] of Object.entries(rule.dependentRequired ?? {})) {
      if (Object.hasOwn(value, key)) {
        for (const field of others) if (!Object.hasOwn(value, field)) fail(`“${key}” requires “${field}”.`)
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (errors.length >= 20) break
      if (!rule.properties || !Object.hasOwn(rule.properties, key)) fail(`Unknown field “${key.slice(0, 60)}”.`)
      else checkShape(child, rule.properties[key], path + '.' + key, errors)
    }
  } else if (rule.type === 'array' && Array.isArray(value) && rule.items) {
    if (value.length < (rule.minItems ?? 0) || value.length > (rule.maxItems ?? Infinity)) {
      fail(`Expected ${rule.minItems ?? 0}–${rule.maxItems} entries.`)
      return
    }
    if (rule.uniqueItems && new Set(value).size !== value.length) fail('Duplicate prerequisite.')
    value.forEach((v, i) => checkShape(v, rule.items!, path + '[' + i + ']', errors))
  } else if (rule.type === 'string' && typeof value === 'string') {
    const length = Array.from(value).length
    if (value.includes('\0') || /[\uD800-\uDFFF]/u.test(value)) fail('Invalid Unicode or NUL character.')
    else if (length < (rule.minLength ?? 0) || length > (rule.maxLength ?? Infinity)) {
      fail(`Expected ${rule.minLength ?? 0}–${rule.maxLength} characters.`)
    } else if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
      if (rule.pattern === '\\S') fail('Enter nonblank text.')
      else if (rule.pattern === definitions.key.pattern) fail('Use a lowercase letter followed by up to 63 lowercase letters, digits, underscores or hyphens.')
      else fail(path === '$.request_id' ? 'Use a lowercase UUID v4.' : 'Use a lowercase UUID.')
    }
  } else if (rule.type === 'integer' && typeof value === 'number' && Number.isSafeInteger(value)) {
    if (rule.const !== undefined && value !== rule.const) fail(`Expected version ${rule.const}.`)
    if (value < (rule.minimum ?? -Infinity) || value > (rule.maximum ?? Infinity)) fail(`Expected ${rule.minimum}–${rule.maximum}.`)
  } else if (rule.enum) {
    if (typeof value !== 'string' || !rule.enum.includes(value)) fail('Choose ' + rule.enum.join(', ') + '.')
  } else fail(`Expected ${rule.type}.`)
}

// JSON.parse silently discards repeated fields. Once syntax is valid, scan
// braces and quoted tokens, decoding escaped names before checking duplicates.
function repeatedField(source: string) {
  const objects: Set<string>[] = []
  for (const match of source.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]/g)) {
    const token = match[0]
    if (token === '{') objects.push(new Set())
    else if (token === '}') objects.pop()
    else if (token.endsWith(':')) {
      const fields = objects.at(-1)!
      const field: string = JSON.parse(token.slice(0, -1))
      if (fields.has(field)) return `Duplicate JSON field at character ${match.index + 1}.`
      fields.add(field)
    }
  }
}

export function allTopics(doc: Curriculum) {
  return doc.stages.flatMap(stage => stage.phases.flatMap(phase => phase.modules.flatMap(module => module.topics)))
}

function validateLinks(doc: ImportDocument, catalog: Catalog, errors: string[]) {
  const phases = doc.stages.flatMap(stage => stage.phases)
  const modules = phases.flatMap(phase => phase.modules)
  const topics = allTopics(doc)
  if (phases.length > 100) errors.push('Maximum 100 phases.')
  if (modules.length > 200) errors.push('Maximum 200 modules.')
  if (topics.length > 500) errors.push('Maximum 500 topics.')
  if (topics.flatMap(t => t.objectives).length > 1000) errors.push('Maximum 1,000 objectives.')
  if (topics.flatMap(t => t.prerequisites).length > 2000) errors.push('Maximum 2,000 prerequisites.')
  if (errors.length) return

  const keys = new Set<string>()
  const mappedTopics = new Set<string>()
  const mappedObjectives = new Set<string>()
  const graph = new Map(topics.map(t => [t.key, t.prerequisites]))
  function checkKey(key: string) {
    if (keys.has(key)) errors.push(`Duplicate curriculum key “${key}”.`)
    keys.add(key)
  }
  for (const topic of topics) {
    checkKey(topic.key)
    const topicId = topic.existing_topic_id
    if (topicId) {
      if (!catalog.topics.has(topicId) || mappedTopics.has(topicId)) errors.push(`${topic.key} — Invalid or duplicate topic mapping.`)
      mappedTopics.add(topicId)
    }
    for (const objective of topic.objectives) {
      checkKey(objective.key)
      const id = objective.existing_objective_id
      if (!id) continue
      if (!topicId || mappedObjectives.has(id) || catalog.objectiveTopics.get(id) !== topicId) {
        errors.push(`${objective.key} — Invalid or duplicate objective mapping. Select an objective of the mapped topic.`)
      }
      mappedObjectives.add(id)
    }
    for (const key of topic.prerequisites) {
      if (!graph.has(key)) errors.push(`${topic.key} — Missing prerequisite “${key}”.`)
      if (key === topic.key) errors.push(`${key} cannot require itself.`)
    }
  }
  const done = new Set<string>()
  const visiting = new Set<string>()
  function visit(key: string) {
    if (done.has(key)) return
    if (visiting.has(key)) {
      errors.push(`Prerequisite cycle through “${key}”.`)
      return
    }
    visiting.add(key)
    for (const required of graph.get(key) ?? []) visit(required)
    visiting.delete(key)
    done.add(key)
  }
  for (const key of graph.keys()) visit(key)
}

export function validateImport(source: string, catalog: Catalog) {
  const bytes = (s: string) => new TextEncoder().encode(s).byteLength
  if (bytes(source) > maxBytes) return { errors: ['Maximum source size is 512 KiB.'] }
  let value: unknown
  try {
    value = JSON.parse(source)
  } catch {
    return { errors: ['Invalid JSON. Check quotes, commas and closing brackets.'] }
  }
  const repeated = repeatedField(source)
  if (repeated) return { errors: [repeated] }
  const errors: string[] = []
  checkShape(value, schema, '$', errors)
  if (errors.length) return { errors }
  const doc = value as ImportDocument
  validateLinks(doc, catalog, errors)
  const { existing_roadmap_id: id, expected_latest_version: expected } = doc.roadmap
  const latest = id && catalog.latest.get(id)
  if (id && (!latest || !expected || latest < expected)) errors.push('Invalid roadmap mapping or expected version. Refresh your library.')
  // A lost response may have committed this append. The RPC checks the
  // receipt first and rejects every fresh request against a stale version.
  const replayOnly = Boolean(latest && expected && latest > expected)
  return errors.length ? { errors: errors.slice(0, 20) } : { doc, errors, replayOnly }
}

export function changedCriteria(previous: Objective, next: Objective) {
  return (['title', 'description', 'rubric', 'target_level'] as const).filter(key => previous[key] !== next[key])
}
