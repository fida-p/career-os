import type { SupabaseClient } from '@supabase/supabase-js'

export type Profile = { user_id: string; display_name: string | null; timezone: string | null; career_stage: string | null }
export type GoalKind = 'learning' | 'career'
export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived'
export type Goal = { id: string; kind: GoalKind; title: string; description: string | null; target_date: string | null; status: GoalStatus }
export type GoalInput = Omit<Goal, 'id'>
const profileFields = 'user_id,display_name,timezone,career_stage'
const goalFields = 'id,kind,title,description,target_date,status'

export async function loadSettings(client: SupabaseClient, userId: string, signal: AbortSignal) {
  const [profile, goals] = await Promise.all([
    client.from('profiles').select(profileFields).eq('user_id', userId).abortSignal(signal).single(),
    client.from('goals').select(goalFields).eq('user_id', userId).order('created_at', { ascending: false }).abortSignal(signal),
  ])
  if (profile.error || !profile.data || goals.error || !goals.data) throw new Error('Settings unavailable')
  return { profile: profile.data as Profile, goals: goals.data as Goal[] }
}

export async function saveProfile(client: SupabaseClient, userId: string, input: Omit<Profile, 'user_id'>) {
  const result = await client.from('profiles').update(input).eq('user_id', userId).select(profileFields).single()
  if (result.error || !result.data) throw new Error('Profile not saved')
  return result.data as Profile
}

export async function saveGoal(client: SupabaseClient, userId: string, input: GoalInput, id?: string) {
  const query = id
    ? client.from('goals').update(input).eq('user_id', userId).eq('id', id)
    : client.from('goals').insert({ ...input, user_id: userId })
  const result = await query.select(goalFields).single()
  if (result.error || !result.data) throw new Error('Goal not saved')
  return result.data as Goal
}
