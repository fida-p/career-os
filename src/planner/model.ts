import { activePlan, dailyBudgets, isoWeekday, type CapacityPlan } from '../capacityData.ts'

export const kinds = ['learning', 'practice', 'revision', 'assessment', 'project', 'career', 'course', 'academic', 'interview', 'other'] as const
export type Task = {
  id: string; revision: number; title: string; kind: typeof kinds[number]
  scheduled_date: string; deadline: string | null; estimated_minutes: number
  status: 'scheduled' | 'completed' | 'deferred' | 'cancelled'
  roadmap_topic_id: string | null; goal_id: string | null; project: string | null
  activity_id: string | null; override_reason: string | null
}
export type Topic = { id: string; title: string; version_id: string }
export type Edge = { roadmap_topic_id: string; prerequisite_topic_id: string }

export function shiftDate(date: string, days: number) {
  const shifted = new Date(date + 'T00:00:00Z')
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}
export function weekDates(date: string) {
  const day = isoWeekday(date)
  return Array.from({ length: 7 }, (_, i) => shiftDate(date, i + 1 - day))
}

function budget(plans: CapacityPlan[], day: string) {
  const plan = activePlan(plans, day)
  if (!plan) return null
  const values = dailyBudgets(plan)
  if (values.some(value => value === null)) return null
  return { day: values[isoWeekday(day) - 1] as number, week: plan.weekly_capacity_minutes }
}
export function dayCapacity(plans: CapacityPlan[], day: string) {
  return budget(plans, day)?.day ?? null
}
export function weekCapacity(plans: CapacityPlan[], date: string) {
  const days = weekDates(date).map(day => budget(plans, day)).filter(day => day !== null)
  if (!days.length) return null
  return Math.min(...days.map(d => d.week), days.reduce((sum, d) => sum + d.day, 0))
}

export function planned(tasks: Task[]) {
  return tasks.reduce((sum, t) => t.status === 'scheduled' || t.status === 'completed'
    ? sum + t.estimated_minutes : sum, 0)
}

export function conflict(tasks: Task[], plans: CapacityPlan[], draft: Task, today: string) {
  const date = draft.scheduled_date
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < today) return 'Choose today or a future date.'
  if (draft.deadline && draft.deadline < date) return 'The task is scheduled after its deadline.'
  const daily = dayCapacity(plans, date)
  const weekly = weekCapacity(plans, date)
  if (daily === null || weekly === null) return 'Set complete study availability in Settings for this date.'
  const week = weekDates(date)
  const other = tasks.filter(t => t.id !== draft.id && week.includes(t.scheduled_date))
  const dayLeft = daily - planned(other.filter(t => t.scheduled_date === date))
  const weekLeft = weekly - planned(other)
  if (draft.estimated_minutes > dayLeft) return 'Daily limit exceeded. Minutes available on this date = ' + Math.max(dayLeft, 0) + '.'
  if (draft.estimated_minutes > weekLeft) return 'Weekly limit exceeded. Minutes available this week = ' + Math.max(weekLeft, 0) + '.'
  return null
}

type Mapping = { activity_id: string | null; roadmap_topic_id: string }
export function completedTopics(tasks: Pick<Task, 'status' | 'roadmap_topic_id' | 'activity_id'>[], mappings: Mapping[]) {
  const done = tasks.filter(t => t.status === 'completed')
  const activities = new Set(done.map(t => t.activity_id))
  const ids = new Set(done.map(t => t.roadmap_topic_id))
  for (const m of mappings) if (m.activity_id && activities.has(m.activity_id)) ids.add(m.roadmap_topic_id)
  return ids
}

export function missingPrerequisites(edges: Edge[], tasks: Task[], mappings: Mapping[] = []) {
  const completed = completedTopics(tasks, mappings)
  const missing = new Map<string, string[]>()
  for (const edge of edges) {
    if (completed.has(edge.prerequisite_topic_id)) continue
    const ids = missing.get(edge.roadmap_topic_id) ?? []
    ids.push(edge.prerequisite_topic_id)
    missing.set(edge.roadmap_topic_id, ids)
  }
  return missing
}
