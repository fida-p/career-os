import { localDate, type CapacityContext, type CapacityPlan } from '../capacityData.ts'
import { ownerRows } from '../rows.ts'
import { missingPrerequisites, type Task, type Edge, type Topic } from './model.ts'

type Name = { id: string; title: string }
type Version = Name & { version_number: number; status: string }
export type Scheduler = Awaited<ReturnType<typeof loadPlanner>>

export async function loadPlanner({ client, userId }: CapacityContext, signal: AbortSignal) {
  const read = <T>(table: string, fields: string, order?: string) => ownerRows<T>(client, userId, signal, table, fields, order)
  const [profile, plans, tasks, goals, versions, topics, links, enrollments, logs, lessons, mappings] = await Promise.all([
    read<{ timezone: string | null }>('profiles', 'timezone', 'user_id'),
    read<CapacityPlan>('study_capacity_plans', 'id,effective_from,weekly_capacity_minutes,daily_availability(weekday,available_minutes)'),
    read<Task>('study_tasks', 'id,title,kind,status,revision,scheduled_date,deadline,estimated_minutes,project,goal_id,roadmap_topic_id,activity_id,override_reason','scheduled_date,deadline,id'),
    read<Name & { status: string }>('goals', 'id,title,status','title,id'),
    read<Version>('roadmap_versions', 'id,title,version_number,status'),
    read<Topic>('roadmap_topics','id,version_id,title','title,id'),
    read<Edge>('topic_prerequisites', 'roadmap_topic_id,prerequisite_topic_id','roadmap_topic_id,prerequisite_topic_id'),
    read<{ version_id: string; status: string }>('roadmap_enrollments', 'version_id,status'),
    read<{ studied_on: string; minutes: number; task_id: string | null }>('study_sessions', 'studied_on,minutes,task_id'),
    read<Name>('course_activities', 'id,title'),
    read<{ activity_id: string | null; roadmap_topic_id: string }>('course_mappings', 'activity_id,roadmap_topic_id'),
  ])
  if (!profile[0]) throw new Error('Access unavailable')
  const timezone = profile[0].timezone
  const today = timezone ? localDate(timezone) : null
  const active = enrollments.find(e => e.status === 'active')?.version_id
  const published = versions.filter(v => v.status === 'published').sort((a,b) => Number(b.id === active) - Number(a.id === active))
  const missing = missingPrerequisites(links, tasks, mappings)
  return { today, timezone, plans, tasks, goals, published, topics, active, missing, logs, lessons, mappings }
}

const messages: Record<string, string> = {
  'Course unavailable for scheduling': 'The course is archived, completed or dropped. Check enrollment in Learn.',
  'Task has linked sessions': 'This task already has sessions. Keep its original topic.',
  'course prerequisite requires override': 'The course activity is blocked. Review its mappings or give a reason to override.',
  'Prerequisite requires override': 'Complete the prerequisite or give a reason to override.',
  'Task changed': 'This task changed. Reload the planner to review it before trying again.',
  'Daily capacity exceeded': 'Daily capacity exceeded. Reduce the estimate or choose another day.',
  'Weekly capacity exceeded': 'Weekly capacity exceeded. Reduce the estimate or choose another week.',
  'Capacity missing': 'Set your study availability in Settings first.',
}
export async function saveTask(client: CapacityContext['client'], task: Task) {
  const { data, error } = await client.rpc('save_study_task', {
    p_id: task.id, p_expected_revision: task.revision, p_title: task.title, p_kind: task.kind,
    p_scheduled_date: task.scheduled_date, p_deadline: task.deadline, p_estimated_minutes: task.estimated_minutes,
    p_status: task.status, p_goal_id: task.goal_id, p_project: task.project, p_roadmap_topic_id: task.roadmap_topic_id,
    p_activity_id: task.activity_id, p_override_reason: task.override_reason,
  })
  if (error || data !== task.id) {
    if (error?.code === '23505' && task.activity_id) throw new Error('This lesson already has a task. Open it from Courses.')
    if (error && Object.hasOwn(messages,error.message)) throw new Error(messages[error.message])
    throw new Error('Save could not be confirmed. Check the task details and reload the planner before retrying.')
  }
}
