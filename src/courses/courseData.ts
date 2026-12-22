import { ownerRows } from '../rows.ts'
import type { SupabaseClient } from '@supabase/supabase-js'
import type {Weight,Check} from './analysis.ts'
import { localDate } from '../capacityData.ts'

type Row = { id: string }
type CatalogRow = Row & { title: string; archived: boolean }
type Provider = CatalogRow & { resource_type: string }
type CatalogItem = CatalogRow & { provider_id: string }
type OptionalText<Keys extends string> = { [K in Keys]: string | null }
export type Course = CatalogItem & { kind: 'course' | 'programme' } & OptionalText<
  'programme_id' | 'institution' | 'instructor' | 'url' | 'description' | 'category' | 'difficulty' |
  'prerequisites' | 'duration' | 'outcomes' | 'certificate' | 'access_cost'>
export type Version = Row & {
  course_id: string; title: string; version_number: number; status: string; structure_known: boolean; priority: number | null
} & OptionalText<'enrolled_on' | 'planned_start' | 'deadline' | 'completed_on' | 'notes'>
export type Activity = Row & {
  version_id: string; position: number; parent_id: string | null; title: string; kind: string; required: boolean
}
type Mapping = Row & { version_id: string; activity_id: string | null; roadmap_topic_id: string; objective_id: string | null }
type Completion = Row & { activity_id: string; completed_on: string; session_id: string }
type Report = Row & { version_id: string; percent: number; reported_on: string; source: string }
type Subscription = CatalogItem & { coverage: string; cost: number | null; recommended_limit: number | null } &
  OptionalText<'starts_on' | 'ends_on' | 'renewal' | 'currency' | 'financial_aid' | 'extra_fees' | 'included_courses'>
type Opportunity = CatalogItem & { url: string; verification: string } & OptionalText<
  'eligibility' | 'relevance' | 'learning_cost' | 'certificate_cost' | 'exam_cost' | 'extra_fees' | 'coverage' | 'deadline' | 'checked_on'>
export type Records = {
  course_providers: Provider
  courses: Course
  course_subscriptions: Subscription
  course_opportunities: Opportunity
  course_versions: Version
  course_reports: Report
}
export type Catalog = Exclude<keyof Records, 'course_versions' | 'course_reports'>
export type Context = { client: SupabaseClient; userId: string }

export function progress(lessons: Pick<Activity, 'id' | 'required'>[], completions: Pick<Completion, 'activity_id'>[], known: boolean) {
  const required = lessons.filter(a => a.required)
  const finished = new Set(completions.map(c => c.activity_id))
  const count = required.filter(a => finished.has(a.id)).length
  if (!known || !required.length) return 'Calculated progress unknown'
  return 'Calculated · ' + count + ' of ' + required.length + ' required (' + Math.round(100 * count / required.length) + '%)'
}

export function availability(item: Pick<Opportunity, 'verification' | 'deadline' | 'checked_on'>, today: string | null) {
  if (item.deadline && today && item.deadline < today) return 'expired'
  if (item.verification !== 'verified') return item.verification
  if (!today || !item.checked_on || item.checked_on > today) return 'unverified'
  return 'verified on ' + item.checked_on
}

export async function loadCourses({ client, userId }: Context, signal: AbortSignal) {
  const rows = <T>(table: string, fields = '*') => ownerRows<T>(client, userId, signal, table, fields)
  const [profile, providers, courses, versions, activities, mappings, completions, reports, subscriptions, opportunities,
    roadmaps, topics, objectives, tasks, weights, checks, competency] = await Promise.all([
    client.from('profiles').select('timezone').eq('user_id',userId).abortSignal(signal).single(),
    rows<Provider>('course_providers'), rows<Course>('courses'), rows<Version>('course_versions'),
    rows<Activity>('course_activities'), rows<Mapping>('course_mappings'), rows<Completion>('course_completions'),
    rows<Report>('course_reports'), rows<Subscription>('course_subscriptions'), rows<Opportunity>('course_opportunities'),
    rows<Row & { title: string; version_number: number; status: string }>('roadmap_versions','id,title,version_number,status'),
    rows<Row & { title: string; version_id: string }>('roadmap_topics','id,title,version_id'),
    rows<Row & { title: string; roadmap_topic_id: string; objective_id: string }>('roadmap_objectives','id,title,roadmap_topic_id,objective_id'),
    rows<Row & { scheduled_date: string; activity_id: string | null; status: string }>('study_tasks','id,scheduled_date,activity_id,status'),
    rows<Weight>('course_activity_weights','id,created_at,activity_id,weight,rationale'),rows<Check>('opportunity_checks','id,created_at,opportunity_id,checked_on,verification,learning_cost,certificate_cost,exam_cost,deadline,source_url,notes'),
    rows<{id:string;created_at:string;roadmap_topic_id:string;level:number}>('competency_events','id,created_at,roadmap_topic_id,level'),
  ])
  if (profile.error) throw new Error('Profile unavailable')
  const today = profile.data.timezone ? localDate(profile.data.timezone) : null
  return {
    today, weights, checks, competency, activities: activities.sort((a,b) => a.position - b.position), mappings, completions, tasks, topics, objectives,
    roadmaps: roadmaps.filter(r => r.status==='published'),
    course_providers: providers, courses, course_versions: versions.sort((a,b) => b.version_number - a.version_number),
    course_reports: reports.sort((a,b) => b.reported_on.localeCompare(a.reported_on)),
    course_subscriptions: subscriptions, course_opportunities: opportunities,
  }
}
export type Data = Awaited<ReturnType<typeof loadCourses>>

function checkResult(error: {code: string} | null, success: boolean) {
  if (!error && success) return
  if (error?.code === '23505') throw new Error('This entry already exists. Reload to check the saved record.')
  if (error?.code.startsWith('23') || error?.code.startsWith('22')) throw new Error('Check dates, mappings, required fields and valid values.')
  throw new Error('Save could not be confirmed. Check your connection and reload before retrying.')
}

export async function saveRecord({ client, userId }: Context, table: keyof Records, id: string, edit: boolean, values: object) {
  const query = edit ? client.from(table).update(values).eq('user_id',userId).eq('id',id) :
    client.from(table).insert({ id, ...values })
  const result = await query.select('id').single()
  checkResult(result.error,result.data?.id === id)
}

export async function addContent({ client }: Context, courseId: string, id: string, version: Version | undefined, form: FormData) {
  const result = await client.rpc('add_course_content', {
    p_course_id: courseId, p_version_id: version?.id ?? id, p_activity_id: version ? id : null,
    p_title: form.get('title'), p_kind: form.get('kind'), p_required: form.has('required'),
    p_parent_id: form.get('parent_id') || null, p_topics: form.getAll('topic'), p_objectives: form.getAll('objective'),
  })
  checkResult(result.error,result.data === id)
}
