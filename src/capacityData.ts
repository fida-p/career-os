import type { SupabaseClient } from '@supabase/supabase-js'

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export type CapacityPlan = { id: string; effective_from: string; weekly_capacity_minutes: number; daily_availability: { weekday: number; available_minutes: number }[] }
export type CapacityContext = { client: SupabaseClient; userId: string }

export function localDate(zone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
export function isoWeekday(date: string) { return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 + 1 }
export function minutesLabel(value: number) { return `${Math.floor(value / 60)}h ${value % 60}m` }
export function activePlan(plans: CapacityPlan[], date: string) { return plans.filter(p => p.effective_from <= date).sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0] }
export function dailyBudgets(plan: CapacityPlan): (number | null)[] {
  return weekdays.map((_, i) => {
    const rows = plan.daily_availability.filter(d => d.weekday === i + 1)
    return rows.length === 1 && Number.isInteger(rows[0].available_minutes) && rows[0].available_minutes >= 0 && rows[0].available_minutes <= 1440 ? rows[0].available_minutes : null
  })
}
export function parseMinutes(input: string, max: number) {
  if (!/^\d+$/.test(input.trim())) return null
  const value = Number(input)
  return Number.isSafeInteger(value) && value >= 0 && value <= max ? value : null
}
export async function loadCapacity(client: SupabaseClient, userId: string, signal: AbortSignal) {
  const [profile, plans] = await Promise.all([
    client.from('profiles').select('timezone').eq('user_id', userId).abortSignal(signal).single(),
    client.from('study_capacity_plans').select('id,effective_from,weekly_capacity_minutes,daily_availability(weekday,available_minutes)').eq('user_id', userId).order('effective_from', { ascending: false }).abortSignal(signal),
  ])
  if (profile.error || !profile.data || plans.error || !plans.data) throw new Error('Capacity unavailable')
  return { timezone: profile.data.timezone as string | null, plans: plans.data as CapacityPlan[] }
}
export async function saveCapacity(client: SupabaseClient, date: string, weekly: number, days: number[], correction: boolean) {
  const result = await client.rpc('save_study_capacity_plan', { p_effective_from: date, p_weekly_capacity_minutes: weekly, p_daily_minutes: days, p_correct_existing: correction })
  if (result.error) {
    if (result.error.code === '23505') throw new Error('A plan already exists for this date. Reload and choose explicit correction if appropriate.')
    if (result.error.code === '22023') throw new Error('Check your saved timezone, effective date and all eight minute budgets.')
    throw new Error('Save could not be confirmed. Reload before retrying to check whether the plan was saved.')
  }
  if (typeof result.data !== 'string') throw new Error('Save could not be confirmed. Reload before retrying.')
  return result.data
}
