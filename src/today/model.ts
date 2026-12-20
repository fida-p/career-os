export type Day = { day: string; budget: number | null; cap: number | null; planned: number; actual: number }
type Item = { id: string; title: string }
export type Dashboard = {
  today: string; timezone: string; active: string | null; week: Day[]
  tasks: (Item & { status: string; kind: string; estimated_minutes: number; project: string | null
    topic: string | null; deadline: string | null; overridden: boolean })[]
  reviews: (Item & { due_date: string; corrective: boolean })[]
  courses: (Item & { course_id: string; version_number: number; status: string })[]
  deadlines: { title: string; deadline: string; href: string }[]
  recent: { id: string; studied_on: string; minutes: number; outcome: string; roadmap_topic_id: string | null }[]
}

export function totals(days: Day[]) {
  const configured = days.filter(d => d.budget !== null && d.cap !== null)
  const ceiling = configured.length ? Math.min(
    configured.reduce((sum, d) => sum + d.budget!, 0),
    ...configured.map(d => d.cap!),
  ) : null
  const planned = days.reduce((sum, d) => sum + d.planned, 0)
  const actual = days.reduce((sum, d) => sum + d.actual, 0)
  return { planned, actual, ceiling, remaining: ceiling === null ? null : ceiling - planned }
}

export function nextAction(data: Dashboard) {
  const task = data.tasks.find(t => t.status === 'scheduled')
  const review = data.reviews[0]
  if (task) return {
    title: task.title, description: [task.topic, task.estimated_minutes + ' min planned', task.deadline && 'Due ' + task.deadline,
      task.overridden && 'Prerequisite override'].filter(Boolean).join(' · '),
    href: '#learn/task/' + task.id, action: 'Log session',
  }
  if (review) return { title: review.title, description: 'Review due ' + review.due_date, href: '#review/' + review.id, action: 'Review now' }
  if (data.week.find(d => d.day === data.today)?.budget == null) {
    return { title: 'Set study availability', description: 'In Settings, open Study availability and choose New plan. Set a weekly limit and the minutes you have each day.', href: '#settings', action: 'Set availability' }
  }
  if (!data.active) return { title: 'Choose your roadmap', description: 'Import a roadmap or activate one you’ve saved. You can also add a task without a roadmap.', href: '#plan/roadmaps', action: 'Open roadmaps' }
  return { title: data.active, description: 'Choose your next task for this roadmap.', href: '#plan/new', action: 'Plan a task' }
}
