import { ownerRows } from '../rows.ts'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Catalog, Curriculum, Heading, ImportDocument, Objective, Topic } from './import.ts'

export type Context = { client: SupabaseClient; userId: string }
export type Roadmap = Heading & { id: string }
export type Version = Roadmap & { roadmap_id: string; version_number: number; status: 'published' | 'draft' }
export type Enrollment = { version_id: string; status: 'active' | 'paused' | 'completed' | 'archived' }
export type Library = { roadmaps: Roadmap[]; versions: Version[]; catalog: Catalog; enrollments: Enrollment[] }

function rows<T>({ client, userId }: Context, signal: AbortSignal, table: string, fields: string, version?: string) {
  const order = table === 'topic_prerequisites' ? 'roadmap_topic_id,prerequisite_topic_id' : 'id'
  return ownerRows<T>(client, userId, signal, table, fields, order, version)
}

export async function loadLibrary(context: Context, signal: AbortSignal): Promise<Library> {
  const [roadmaps, versions, topics, objectives, enrollments] = await Promise.all([
    rows<Roadmap>(context, signal, 'roadmaps', 'id,title,description'),
    rows<Version>(context, signal, 'roadmap_versions', 'id,title,description,status,roadmap_id,version_number'),
    rows<{ id: string }>(context, signal, 'topics', 'id'),
    rows<{ id: string; topic_id: string }>(context, signal, 'learning_objectives', 'id,topic_id'),
    rows<Enrollment>(context, signal, 'roadmap_enrollments', 'version_id,status'),
  ])
  roadmaps.sort((a, b) => a.title.localeCompare(b.title))
  versions.sort((a, b) => b.version_number - a.version_number)
  const latest = new Map<string, number>()
  for (const v of versions) if (!latest.has(v.roadmap_id)) latest.set(v.roadmap_id, v.version_number)
  return {
    roadmaps, versions, enrollments,
    catalog: { latest, topics: new Set(topics.map(t => t.id)), objectiveTopics: new Map(objectives.map(o => [o.id, o.topic_id])) },
  }
}

type Group = Roadmap & { position: number }
type Member = Group & Omit<Topic, 'key' | 'prerequisites' | 'objectives'> & { module_id: string; topic_id: string }
type Snapshot = Omit<Objective, 'key'> & { roadmap_topic_id: string; objective_id: string; position: number }
type Edge = { roadmap_topic_id: string; prerequisite_topic_id: string }
const heading = (row: Heading) => ({ title: row.title, description: row.description ?? undefined })
const position = (a: { position: number }, b: { position: number }) => a.position - b.position

export async function loadVersion(context: Context, version: Version, signal: AbortSignal): Promise<Curriculum> {
  const read = <T>(table: string, fields: string) => rows<T>(context, signal, table, fields, version.id)
  const base = 'id,title,description,position'
  const [stages, phases, modules, topics, objectives, edges] = await Promise.all([
    read<Group>('roadmap_stages', base),
    read<Group & { stage_id: string }>('roadmap_phases', base + ',stage_id'),
    read<Group & { phase_id: string }>('roadmap_modules', base + ',phase_id'),
    read<Member>('roadmap_topics', base + ',module_id,topic_id,difficulty,estimated_minutes,priority,target_level'),
    read<Snapshot>('roadmap_objectives', base + ',roadmap_topic_id,objective_id,rubric,target_level'),
    read<Edge>('topic_prerequisites', 'roadmap_topic_id,prerequisite_topic_id'),
  ])
  // Local keys are not persisted. Generate new ones for the editable
  // next-version document, preserving explicit stable IDs and references.
  const keys = new Map(topics.map((t, i) => [t.id, 'topic-' + (i + 1)]))
  const byTopic = new Map<string, Objective[]>()
  objectives.sort(position).forEach((o, i) => {
    const list = byTopic.get(o.roadmap_topic_id) ?? []
    list.push({
      title: o.title, description: o.description, key: 'objective-' + (i + 1),
      rubric: o.rubric ?? undefined, target_level: o.target_level ?? undefined, existing_objective_id: o.objective_id,
    })
    byTopic.set(o.roadmap_topic_id, list)
  })
  function member(t: Member): Topic {
    return {
      ...heading(t), key: keys.get(t.id)!, existing_topic_id: t.topic_id,
      difficulty: t.difficulty ?? undefined, estimated_minutes: t.estimated_minutes ?? undefined,
      priority: t.priority ?? undefined, target_level: t.target_level ?? undefined,
      objectives: byTopic.get(t.id) ?? [],
      prerequisites: edges.filter(e => e.roadmap_topic_id === t.id).map(e => keys.get(e.prerequisite_topic_id)!),
    }
  }
  return {
    roadmap: heading(version),
    stages: stages.sort(position).map(stage => ({
      ...heading(stage),
      phases: phases.filter(p => p.stage_id === stage.id).sort(position).map(phase => ({
        ...heading(phase),
        modules: modules.filter(m => m.phase_id === phase.id).sort(position).map(module => ({
          ...heading(module), topics: topics.filter(t => t.module_id === module.id).sort(position).map(member),
        })),
      })),
    })),
  }
}

export async function importRoadmap(client: SupabaseClient, doc: ImportDocument) {
  const { data, error } = await client.rpc('import_roadmap', { p_document: doc })
  if (error?.code === '42501') throw new Error('Owner access required. Sign in again.')
  if (error?.code === '22023') {
    if (error.message.startsWith('Request ID already used')) throw new Error('Request ID used for another document. Choose a new ID only for a new import.')
    if (error.message.startsWith('Roadmap changed')) throw new Error('Version changed. Refresh the library and review the latest version.')
    throw new Error('Import rejected. Check the document, size and mappings against the latest library.')
  }
  if (error || !data || typeof data.replayed !== 'boolean' || typeof data.roadmap_id !== 'string' ||
      typeof data.version_id !== 'string' || !Number.isInteger(data.version_number) || data.version_number < 1) {
    throw new Error('Save unconfirmed. Retry with the same document and request ID.')
  }
  return data as { replayed: boolean; version_id: string; roadmap_id: string; version_number: number }
}

export type Status = Enrollment['status']
const transitions: Record<Status | 'new', Status[]> = {
  new: ['active', 'archived'],
  active: ['paused', 'completed', 'archived'],
  paused: ['active', 'completed', 'archived'],
  completed: ['archived'],
  archived: ['paused'],
}

export function lifecycle(library: Library, version: Version) {
  const current = library.enrollments.find(e => e.version_id === version.id)?.status ?? null
  const active = library.enrollments.find(e => e.status === 'active')?.version_id ?? null
  return { current, active, choices: transitions[current ?? 'new'] }
}

export async function changeStatus(client: SupabaseClient, library: Library, version: Version, desired: Status) {
  const { current, active, choices } = lifecycle(library, version)
  if (!choices.includes(desired) || version.status !== 'published') return 'Refresh and choose an available status.'
  const { error, data } = await client.rpc('set_roadmap_status', {
    p_version: version.id, p_status: desired, p_expected: current, p_active: active,
  })
  if (error?.code === '40001') return 'Your library changed. Refresh and review the current status.'
  if (error?.code === '42501') return 'Owner access required. Sign in again.'
  if (error || typeof data !== 'string') return 'Change unconfirmed. Refresh the library before retrying.'
  return null
}
