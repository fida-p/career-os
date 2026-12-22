import {useState,useEffect} from 'react'
import type {Context} from '../learning/data'
import {ownerRows} from '../rows'
import {nextAction,totals,type Dashboard} from '../today/model'
import {newest,type EventRow} from '../progress/model'
import {minutesLabel} from '../capacityData'
import '../progress/Progress.css'

type Advice={title:string;reason:string;href:string;label:string}
type Mode='Coach'|'Tutor'|'Examiner'|'Project supervisor'|'Career strategist'
async function loadMentor({client,userId}:Context,signal:AbortSignal){
 const read=<T,>(table:string,fields:string)=>ownerRows<T>(client,userId,signal,table,fields)
 const [today,mistakes,corrections,questions,attempts,projects,updates,applications,appUpdates]=await Promise.all([
  client.rpc('read_today').abortSignal(signal),
  read<EventRow&{summary:string;corrective_action:string;reassess_on:string|null}>('learning_mistakes','id,created_at,summary,corrective_action,reassess_on'),
  read<EventRow&{mistake_id:string;state:string}>('mistake_updates','id,created_at,mistake_id,state'),
  read<{id:string;prompt:string}>('assessment_questions','id,prompt'),
  read<EventRow&{question_id:string;matched:boolean|null}>('assessment_attempts','id,created_at,question_id,matched'),
  read<EventRow&{title:string;success_criteria:string}>('portfolio_projects','id,created_at,title,success_criteria'),
  read<EventRow&{project_id:string;state:string;milestone:string;due_on:string|null}>('project_updates','id,created_at,project_id,state,milestone,due_on'),
  read<EventRow&{role:string;company:string}>('job_applications','id,created_at,role,company'),
  read<EventRow&{application_id:string;stage:string;next_action:string;follow_up_on:string|null}>('application_updates','id,created_at,application_id,stage,next_action,follow_up_on')
 ])
 if(today.error||!today.data)throw Error('Workspace unavailable')
 const dashboard=today.data as Dashboard
 return {dashboard,mistakes:newest(mistakes).filter(m=>newest(corrections).find(c=>c.mistake_id===m.id)?.state!=='resolved'),questions,attempts:newest(attempts),projects:newest(projects),updates:newest(updates),applications:newest(applications),appUpdates:newest(appUpdates)}
}
type Data=Awaited<ReturnType<typeof loadMentor>>
function recommendations(data:Data,mode:Mode):Advice[]{
 const d=data.dashboard
 const suggestion=nextAction(d)
 const period=totals(d.week)
 const coach:Advice={title:suggestion.title,reason:suggestion.description,href:suggestion.href,label:suggestion.action}
 const due=data.mistakes.filter(m=>m.reassess_on&&m.reassess_on<=d.today)
 const correction=(due.length?due:data.mistakes)[0]
 const question=data.questions.find(q=>data.attempts.find(a=>a.question_id===q.id)?.matched===false)??data.questions.find(q=>!data.attempts.some(a=>a.question_id===q.id))
 const project=data.projects.find(p=>!['completed','archived'].includes(data.updates.find(u=>u.project_id===p.id)?.state??'planned'))
 const application=data.applications.find(a=>{const u=data.appUpdates.find(u=>u.application_id===a.id);return u?.follow_up_on&&u.follow_up_on<=d.today&&!['offer','rejected','withdrawn'].includes(u.stage)})??data.applications.find(a=>!['offer','rejected','withdrawn'].includes(data.appUpdates.find(u=>u.application_id===a.id)?.stage??'saved'))
 if(mode==='Tutor')return [
  correction?{title:'Practice the recorded mistake: '+correction.summary,reason:correction.corrective_action,href:'#review/mistakes',label:'Open mistake journal'}:{title:'Choose an objective and explain it independently',reason:'Read a published topic’s objectives, write an example, then log evidence. No mistakes are currently open.',href:'#learn',label:'Open learning'},
  {title:'Revisit prior knowledge',reason:d.reviews.length+' reviews due in the saved queue. Recall first, then check the answer.',href:'#review',label:'Open reviews'}
 ]
 if(mode==='Examiner')return [question?{title:question.prompt,reason:'This question has an incorrect latest attempt or no attempt yet. Submit before revealing feedback.',href:'#review/assessments',label:'Open assessments'}:{title:'Set a new assessment',reason:'Create a question from a topic objective and use an exact, numeric or manual rubric check.',href:'#review/assessments',label:'Question bank'},
  {title:'Test independent reasoning',reason:'Use the local expression practice tool or a rubric response. Test output never changes competency automatically.',href:'#review/practice',label:'Practice lab'}]
 if(mode==='Project supervisor')return [project?{title:project.title,reason:'Success criteria: '+project.success_criteria,href:'#build',label:'Review project milestones'}:{title:'Select a demonstrable project',reason:'Define a real problem and measurable success criteria before writing code.',href:'#build',label:'Open projects'},
  {title:'Check the supporting evidence',reason:'Separate implementation, successful tests, verified deployment and failed attempts. Cite actual evidence only.',href:'#build/evidence',label:'Review evidence'}]
 if(mode==='Career strategist')return [application?{title:application.role+' · '+application.company,reason:data.appUpdates.find(u=>u.application_id===application.id)?.next_action??'Map required skills before deciding how to prepare.',href:'#career/readiness',label:'Compare requirements'}:{title:'Save one real role',reason:'Use the original job description and source URL. There is no automatically discovered vacancy.',href:'#career',label:'Open applications'},
  {title:'Sustainable career growth',reason:'Use a time-bounded development cycle and retain all prior history.',href:'#career/growth',label:'Growth cycles'}]
 return [coach,{title:'Review the current weekly budget',reason:'Planned '+minutesLabel(period.planned)+' · logged '+minutesLabel(period.actual)+' · limit '+(period.ceiling===null?'unset':minutesLabel(period.ceiling))+'. Preview recovery before moving unfinished work.',href:'#plan',label:'Open planner'},
  ...(due.length?[{title:due.length+' corrective actions due',reason:'Review the recorded causes and reassess before adding new topics.',href:'#review/mistakes',label:'Review mistakes'}]:[])]
}
export default function Mentor(context:Context){
 const {client,userId}=context
 const [data,setData]=useState<Data|null>(null)
 const [error,setError]=useState(false)
 const [retry,setRetry]=useState(0)
 const [mode,setMode]=useState<Mode>('Coach')
 useEffect(()=>{const controller=new AbortController();void loadMentor({client,userId,route:'mentor'},controller.signal).then(d=>{if(!controller.signal.aborted){setData(d);setError(false)}}).catch(()=>{if(!controller.signal.aborted)setError(true)});return()=>controller.abort()},[client,userId,retry])
 if(error)return <section className="panel"><p role="alert">Mentor could not load the workspace. Review your profile timezone or connection. All manual workflows remain available.</p><button className="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></section>
 if(!data)return <p role="status">Reading saved records…</p>
 return <div className="progress-layout"><section className="progress-intro"><h2>Private learning mentor</h2><p>Rule-based guidance using saved CareerOS records. No generative AI, model fees, external requests or automatic edits.</p></section>
 <label htmlFor="mentor-mode">Mentor mode</label><select id="mentor-mode" value={mode} onChange={e=>setMode(e.target.value as Mode)}>{(['Coach','Tutor','Examiner','Project supervisor','Career strategist'] as const).map(m=><option key={m}>{m}</option>)}</select>
 {recommendations(data,mode).map(a=><section className="panel" key={a.title}><h2>{a.title}</h2><p>{a.reason}</p><a className="button" href={a.href}>{a.label}</a></section>)}
 </div>
}
