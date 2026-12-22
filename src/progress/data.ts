import type { Context, Topic, StudySession, Task } from '../learning/data.ts'
import { localDate } from '../capacityData.ts'
import { ownerRows } from '../rows.ts'
import { newest, type EventRow } from './model.ts'

export type Question = EventRow & { roadmap_topic_id: string; prompt: string; grading: 'exact' | 'rubric' | 'numeric' }
export type Attempt = EventRow & { question_id: string; answer: string; assistance: string; matched: boolean | null }
export type Evaluation = EventRow & { attempt_id: string; passed: boolean; evidence: string }
export type Competency = EventRow & { roadmap_topic_id: string; level: number; attempt_id: string | null; session_id: string | null; rationale: string }
export type Mistake = EventRow & { roadmap_topic_id: string; attempt_id: string | null; summary: string; root_cause: string; corrective_action: string; reassess_on: string | null }
export type MistakeUpdate = EventRow & { mistake_id: string; state: string; evidence: string }
export type Project = EventRow & { title: string; problem: string; success_criteria: string; repository_url: string | null }
export type ProjectUpdate = EventRow & { project_id: string; state: string; milestone: string; details: string; evidence_url: string | null; due_on: string | null }
export type Application = EventRow & { company: string; role: string; location: string | null; source_url: string | null; description: string; must_have: string | null; preferred: string | null }
export type ApplicationUpdate = EventRow & { application_id: string; stage: string; event_on: string; next_action: string; follow_up_on: string | null; feedback: string | null }
export type Interview = EventRow & { application_id: string | null; practiced_on: string; area: string; question: string; response: string; feedback: string; next_practice: string }
export type Period = EventRow & { period_start: string; period_end: string; reflection: string; blockers: string; priority_one: string; priority_two: string | null; priority_three: string | null }
export async function loadProgress({client,userId,route}: Context, signal: AbortSignal) {
  const read = <T,>(table: string, fields: string, order?: string) => ownerRows<T>(client,userId,signal,table,fields,order)
  const events = <T extends EventRow>(table: string, fields: string) => read<T>(table,'id,created_at,'+fields).then(newest)
  const study = route.startsWith('review/')
  const insight = route==='insights'
  const build = route.startsWith('build')
  const career = route.startsWith('career')
  const [profile,versions,topics,sessions,tasks,questions,attempts,evaluations,competency,mistakes,mistakeUpdates,projects,projectUpdates,applications,applicationUpdates,interviews,periods] = await Promise.all([
    read<{timezone: string | null}>('profiles','timezone','user_id'),
    study ? read<{id:string;title:string;version_number:number;status:string}>('roadmap_versions','id,title,version_number,status') : [],
    study ? read<Topic>('roadmap_topics','id,version_id,topic_id,title,description') : [],
    route==='review/competency' || insight ? read<StudySession>('study_sessions','id,task_id,roadmap_topic_id,objective_id,studied_on,minutes,source,outcome,assistance,notes,evidence,completed_task,created_at') : [],
    insight ? read<Task>('study_tasks','id,revision,activity_id,title,status,scheduled_date,estimated_minutes,roadmap_topic_id') : [],
    study ? events<Question>('assessment_questions','roadmap_topic_id,prompt,grading') : [],
    study ? events<Attempt>('assessment_attempts','question_id,answer,assistance,matched') : [],
    study ? events<Evaluation>('assessment_evaluations','attempt_id,passed,evidence') : [],
    route==='review/competency' ? events<Competency>('competency_events','roadmap_topic_id,level,attempt_id,session_id,rationale') : [],
    route==='review/mistakes' || insight ? events<Mistake>('learning_mistakes','roadmap_topic_id,attempt_id,summary,root_cause,corrective_action,reassess_on') : [],
    route==='review/mistakes' || insight ? events<MistakeUpdate>('mistake_updates','mistake_id,state,evidence') : [],
    build ? events<Project>('portfolio_projects','title,problem,success_criteria,repository_url') : [],
    build ? events<ProjectUpdate>('project_updates','project_id,state,milestone,details,evidence_url,due_on') : [],
    career ? events<Application>('job_applications','company,role,location,source_url,description,must_have,preferred') : [],
    career && route!=='career/interviews' ? events<ApplicationUpdate>('application_updates','application_id,stage,event_on,next_action,follow_up_on,feedback') : [],
    route==='career/interviews' ? events<Interview>('interview_records','application_id,practiced_on,area,question,response,feedback,next_practice') : [],
    insight ? events<Period>('period_reviews','period_start,period_end,reflection,blockers,priority_one,priority_two,priority_three') : [],
  ])
  if (!profile[0]) throw new Error('Profile unavailable')
  const today = profile[0].timezone ? localDate(profile[0].timezone) : null
  return {today,versions,topics,sessions,tasks,questions,attempts,evaluations,competency,mistakes,mistakeUpdates,projects,projectUpdates,applications,applicationUpdates,interviews,periods}
}
export type Progress = Awaited<ReturnType<typeof loadProgress>>
export type Payload = Record<string, string | number | boolean | null>
export async function saveEntry(context: Context, target: string, id: string, values: Payload, rpc: boolean) {
  if (rpc) {
    const result = await context.client.rpc(target,{p_id:id,...values})
    if (!result.error && result.data === id) return
    if (result.error?.code === '22023' || result.error?.code === '23514') throw new Error('Check the values and the evidence requirements.')
    if (result.error?.code === '40001' || result.error?.code === '23505') throw new Error('This request conflicts with saved history. Reload before recording a correction.')
    throw new Error('Save unconfirmed. Retry unchanged, or reload to check history.')
  }
  const result = await context.client.from(target).insert({id,user_id:context.userId,...values}).select('id').single()
  if (!result.error && result.data?.id === id) return
  if (result.error?.code === '23505') {
    const existing = await context.client.from(target).select(Object.keys(values).join(',')).eq('id',id).eq('user_id',context.userId).single()
    const row = existing.data as unknown as Payload | null
    if (!existing.error && row && Object.entries(values).every(([key,value]) => row[key] === value)) return
  }
  if (result.error?.code === '23514' || result.error?.code === '23502') throw new Error('Check the required fields, dates and link formats.')
  throw new Error('Save unconfirmed. Retry unchanged, or reload to check history.')
}
