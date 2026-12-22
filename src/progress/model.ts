export type EventRow = { id: string; created_at: string }
export function newest<T extends EventRow>(items: T[]) {
  return [...items].sort((a,b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
}
export function latest<T extends EventRow>(items: T[], predicate: (item: T) => boolean) {
  return newest(items.filter(predicate))[0]
}
export const levels = ['Unassessed / needs work', 'Recall', 'Explain', 'Apply independently', 'Build', 'Transfer']
export function dateWindow(end: string, days: number) {
  const endDate = new Date(end + 'T00:00:00Z')
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(endDate)
    date.setUTCDate(date.getUTCDate() - days + i + 1)
    return date.toISOString().slice(0,10)
  })
}
export function studyTotals(dates: string[], tasks: { scheduled_date: string; estimated_minutes: number; status: string }[], sessions: { studied_on: string; minutes: number }[]) {
  return dates.map(date => ({
    date,
    planned: tasks.filter(t => t.scheduled_date === date && ['scheduled','completed'].includes(t.status)).reduce((sum,t) => sum + t.estimated_minutes, 0),
    actual: sessions.filter(s => s.studied_on === date).reduce((sum,s) => sum + s.minutes, 0),
  }))
}
