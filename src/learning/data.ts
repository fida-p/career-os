import { completedTopics } from '../planner/model.ts'
import { ownerRows } from '../rows.ts'
import type { SupabaseClient } from '@supabase/supabase-js'
import { localDate } from '../capacityData.ts'

export type Context = { client: SupabaseClient; userId: string; route: string }
export type Topic = { id: string; version_id: string; topic_id: string; title: string; description: string | null }
export type Task = { revision: number; activity_id: string | null; id: string; title: string; status: 'scheduled' | 'completed' | 'deferred' | 'cancelled'; scheduled_date: string; estimated_minutes: number; roadmap_topic_id: string | null }
type Version = { id: string; title: string; version_number: number }
type Edge = { roadmap_topic_id: string; prerequisite_topic_id: string }
type Objective = {
  roadmap_topic_id: string; objective_id: string; position: number; title: string
  description: string; rubric: string | null; target_level: number | null
}
export type StudySession = {
  id: string; task_id: string | null; roadmap_topic_id: string | null; objective_id: string | null
  studied_on: string; minutes: number; source: string; outcome: string; assistance: string
  notes: string | null; evidence: string | null; completed_task: boolean; created_at: string
}
export type StudyNote = {
  id: string; roadmap_topic_id: string | null; session_id: string | null; previous_id: string | null
  body: string; created_at: string
}
export type Review = {
  id: string; version_id: string; roadmap_topic_id: string; learned_on: string; last_reviewed_on: string | null
  step: number; revision: number; due_date: string; corrective: boolean
}
type Attempt = {
  id: string; review_id: string; expected_revision: number; rating: string; reviewed_on: string | null
  reflection: string | null; override_reason: string | null; next_due: string; created_at: string
}

export async function loadLearning(context: Context, signal: AbortSignal) {
  const read = <T>(table: string, fields: string, order?: string) =>
    ownerRows<T>(context.client, context.userId, signal, table, fields, order)
  const reviewing = context.route.startsWith('review')
  const [profile, versions, topics, items, attempts, enrollments, tasks, edges, objectives, sessions, notes, mappings] = await Promise.all([
    read<{ timezone: string | null }>('profiles', 'timezone', 'user_id'),
    read<Version & { status: string }>('roadmap_versions', 'id,title,version_number,status').then(list => list.filter(v => v.status === 'published')),
    read<Topic>('roadmap_topics', 'id,version_id,topic_id,title,description'),
    read<Review>('review_items', 'id,version_id,roadmap_topic_id,learned_on,last_reviewed_on,step,revision,due_date,corrective'),
    reviewing ? read<Attempt>('review_attempts', 'id,review_id,expected_revision,rating,reviewed_on,reflection,override_reason,next_due,created_at') : [],
    reviewing ? [] : read<{ version_id: string; status: string }>('roadmap_enrollments', 'version_id,status'),
    reviewing ? [] : read<Task>('study_tasks', 'id,title,status,scheduled_date,estimated_minutes,roadmap_topic_id,activity_id,revision'),
    reviewing ? [] : read<Edge>('topic_prerequisites', 'roadmap_topic_id,prerequisite_topic_id', 'roadmap_topic_id,prerequisite_topic_id'),
    reviewing ? [] : read<Objective>('roadmap_objectives', 'roadmap_topic_id,objective_id,position,title,description,rubric,target_level'),
    reviewing ? [] : read<StudySession>('study_sessions', 'id,task_id,roadmap_topic_id,objective_id,studied_on,minutes,source,outcome,assistance,notes,evidence,completed_task,created_at'),
    reviewing ? [] : read<StudyNote>('study_notes', 'id,roadmap_topic_id,session_id,previous_id,body,created_at'),
    reviewing ? [] : read<{ activity_id: string | null; roadmap_topic_id: string }>('course_mappings','activity_id,roadmap_topic_id'),
  ])
  if (!profile[0]) throw new Error('Profile unavailable.')
  const today = profile[0].timezone ? localDate(profile[0].timezone) : null
  const published = new Map(versions.map(v => [v.id, v]))
  const catalog = topics.filter(t => published.has(t.version_id)).sort((a,b) => a.title.localeCompare(b.title))
  const finished = completedTopics(tasks, mappings)
  return {
    today, versions, catalog, published, edges, finished, mappings,
    active: enrollments.find(e => e.status === 'active')?.version_id,
    tasks: tasks.sort((a,b) => a.scheduled_date.localeCompare(b.scheduled_date)),
    objectives: objectives.sort((a,b) => a.position - b.position),
    sessions: sessions.sort((a,b) => b.studied_on.localeCompare(a.studied_on) || b.created_at.localeCompare(a.created_at)),
    notes: notes.sort((a,b) => b.created_at.localeCompare(a.created_at)),
    items: items.sort((a,b) => a.due_date.localeCompare(b.due_date)),
    attempts: attempts.sort((a,b) => b.expected_revision - a.expected_revision),
  }
}
export type Records = Awaited<ReturnType<typeof loadLearning>>

export function label(version?: Version) {
  return version ? `${version.title} · v${version.version_number}` : 'Unknown roadmap'
}

export function criteriaMatch(a: Objective, b: Objective) {
  return a.objective_id === b.objective_id && a.title === b.title && a.description === b.description &&
    a.rubric === b.rubric && a.target_level === b.target_level
}

export function currentNote(notes: StudyNote[]) {
  const replaced = new Set(notes.map(n => n.previous_id))
  return notes.find(n => !replaced.has(n.id))
}

export function resourceHref(source: string) {
  try {
    const url = new URL(source)
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href
  } catch { /* Plain text sources remain readable. */ }
}

export type Action = 'log_study_session' | 'append_study_note' | 'record_review'
export type Payload = Record<string, string | number | boolean | null>

export async function submit(client: SupabaseClient, action: Action, id: string, payload: Payload) {
  const result = await client.rpc(action, { p_id: id, ...payload })
  if (!result.error && result.data === id) return null
  switch (result.error?.code) {
    case '23505':
    case '40001': return 'This record changed. Copy any unsaved text and reload before retrying.'
    case '42501': return 'Access denied. Check your sign-in and retry.'
    case '22023':
    case '23514': return 'Check the values and your profile timezone. Reload if this record has changed.'
    default: return 'Save unconfirmed. Retry unchanged here or reload to check your history first.'
  }
}
