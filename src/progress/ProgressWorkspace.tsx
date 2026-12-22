import Practice from '../advanced/Practice'
import { useEffect, useState, type ReactNode } from 'react'
import type { Context } from '../learning/data.ts'
import { resourceHref } from '../learning/data.ts'
import { minutesLabel } from '../capacityData.ts'
import { loadProgress, type Progress, type Attempt, type Payload } from './data.ts'
import { dateWindow, latest, levels, studyTotals } from './model.ts'
import { EntryForm } from './Forms.tsx'
import { field, select, options, date, type Field, type Option } from './fields.ts'
import './Progress.css'

type View = { context: Context; data: Progress; saved: () => void }
const text = (key: string,label: string,max=200,optional=false): Field => ({key,label,max,optional})
const url = (key: string,label: string): Field => ({key,label,type:'url',optional:true,max:2048})
const rpcMap = (v: Record<string,string|null>): Payload => Object.fromEntries(Object.entries(v).map(([k,val]) => ['p_'+k,val]))
function topicTitle(data: Progress,id: string) {
  const topic = data.topics.find(t=>t.id===id)
  const version = data.versions.find(v=>v.id===topic?.version_id)
  return topic ? topic.title + (version ? ' · '+version.title+' v'+version.version_number : '') : 'Unavailable topic'
}
function topicOptions(data: Progress,published=false): Option[] {
  return data.topics.filter(t=>!published || data.versions.some(v=>v.id===t.version_id && v.status==='published')).map(t=>({value:t.id,label:topicTitle(data,t.id)})).sort((a,b)=>a.label.localeCompare(b.label))
}
function attemptOptions(data: Progress): Option[] {
  return data.attempts.map(a=>({value:a.id,label:(data.questions.find(q=>q.id===a.question_id)?.prompt.slice(0,75) ?? 'Attempt')+' · '+a.created_at.slice(0,10)+' · '+outcome(data,a)}))
}
function outcome(data: Progress,a: Attempt) {
  const evaluation=data.evaluations.find(e=>e.attempt_id===a.id)
  return a.matched===true?'Matched':a.matched===false?'Not matched':evaluation?evaluation.passed?'Rubric: passed':'Rubric: needs practice':'Awaiting rubric review'
}
function SafeLink({value,label}: {value:string|null;label:string}) {
  const href = value ? resourceHref(value) : undefined
  return href ? <a href={href} target="_blank" rel="noreferrer">{label}</a> : null
}
function Empty({children}: {children: ReactNode}) { return <p className="progress-empty">{children}</p> }
function Feedback({context,id}: {context:Context;id:string}) {
  const [feedback,setFeedback]=useState('')
  const [busy,setBusy]=useState(false)
  async function reveal() {
    setBusy(true)
    try {
      const result=await context.client.rpc('read_assessment_feedback',{p_attempt:id})
      setFeedback(!result.error && typeof result.data==='string'?result.data:'Feedback unavailable. Retry.')
    } catch {setFeedback('Feedback unavailable. Retry.')}
    finally {setBusy(false)}
  }
  return <div className="progress-feedback"><button className="button" onClick={reveal} disabled={busy}>{busy?'Loading…':'Reveal answer / rubric'}</button>{feedback && <p role="status" className="progress-copy">{feedback}</p>}</div>
}
function Assessments({context,data,saved}: View) {
  return <div className="progress-layout">
    <section className="progress-intro"><h2>Practice by topic</h2><p>Attempt a question before revealing its answer. Exact checks compare trimmed, case-insensitive text. Numeric checks compare decimal or fraction values exactly; open-ended work uses your written rubric review.</p></section>
    <section className="panel">
      <h2>Question bank <span className="meta">{data.questions.length}</span></h2>
      {topicOptions(data,true).length ? <EntryForm context={context} saved={saved} title="Add a question" target="create_assessment_question" rpc map={rpcMap} fields={[
        select('topic','Published roadmap topic',topicOptions(data,true)),field('prompt','Question'),
        select('grading','Grading method',[{value:'exact',label:'Exact text match'},{value:'rubric',label:'Manual rubric (code, explanation, project)'},{value:'numeric',label:'Exact numeric (decimal or fraction)'}]),field('solution','Expected answer or grading rubric')
      ]}/> : <Empty>Publish a <a href="#plan/roadmaps">roadmap</a> to create topic-specific questions.</Empty>}
      {!data.questions.length && <Empty>No questions yet.</Empty>}
      {data.questions.map(q=><article className="progress-record" key={q.id}><p className="meta">{topicTitle(data,q.roadmap_topic_id)} · {q.grading==='exact'?'Exact check':q.grading==='numeric'?'Numeric equivalence':'Rubric'}</p><h3>{q.prompt}</h3>
        <EntryForm context={context} saved={saved} title="Attempt question" submitLabel="Submit answer" target="submit_assessment_attempt" rpc map={v=>({...rpcMap(v),p_question:q.id})} fields={[field('answer','Your response'),select('assistance','How did you answer?',options(['independent','assisted']))]}/>
        <details><summary>Attempt history ({data.attempts.filter(a=>a.question_id===q.id).length})</summary>
          {data.attempts.filter(a=>a.question_id===q.id).map(a=><div key={a.id} className="progress-history"><div className="progress-heading"><strong>{outcome(data,a)}</strong><span className="meta">{a.assistance} · {a.created_at.slice(0,10)}</span></div><p className="progress-copy">{a.answer}</p><Feedback context={context} id={a.id}/>
            {a.matched===null && !data.evaluations.some(e=>e.attempt_id===a.id) && <EntryForm context={context} saved={saved} title="Record rubric evaluation" target="evaluate_assessment_attempt" rpc map={v=>({p_attempt:a.id,p_passed:v.passed==='yes',p_evidence:v.evidence})} fields={[select('passed','Meets the rubric?',options(['yes','no'])),field('evidence','Compare the response to the criteria')]}/>}
            {data.evaluations.filter(e=>e.attempt_id===a.id).map(e=><p key={e.id} className="progress-copy">{e.evidence}</p>)}
          </div>)}
        </details>
      </article>)}
    </section>
  </div>
}
function Competency({context,data,saved}: View) {
  const recorded=data.topics.filter(t=>data.competency.some(e=>e.roadmap_topic_id===t.id))
  const sessionOptions=data.sessions.filter(s=>s.roadmap_topic_id && s.evidence?.trim()).map(s=>({value:s.id,label:topicTitle(data,s.roadmap_topic_id!)+' · '+s.studied_on+' · '+s.assistance}))
  return <div className="progress-layout">
    <section className="progress-intro"><h2>Evidence, not activity points</h2><p>Study minutes and completed tasks do not increase your level automatically. L3 requires independent evidence; L4–L5 require a study session with practical evidence. Levels are self-assessed and can be revised.</p></section>
    <section className="panel"><h2>Record a competency decision</h2>
      {topicOptions(data).length ? <EntryForm context={context} saved={saved} title="Add evidence" target="record_competency" rpc map={v=>({...rpcMap(v),p_level:Number(v.level)})} fields={[
        select('topic','Topic',topicOptions(data)),select('level','Level',levels.map((label,i)=>({value:String(i),label:'L'+i+' · '+label}))),
        select('attempt','Assessment attempt (choose one source)',attemptOptions(data),true),select('session','Study session with evidence (choose one source)',sessionOptions,true),field('rationale','Why does this evidence support the level?')
      ]}/> : <Empty>Add a roadmap topic first.</Empty>}
      {!recorded.length && <Empty>No competency judgments yet. <a href="#review/assessments">Attempt a question</a> or <a href="#learn">log study evidence</a>.</Empty>}
      {recorded.map(t=>{const current=latest(data.competency,e=>e.roadmap_topic_id===t.id)!; return <article className="progress-record" key={t.id}><div className="progress-heading"><h3>{topicTitle(data,t.id)}</h3><span className="progress-state">L{current.level}</span></div><div className="level-track" role="img" aria-label={'Level '+current.level+' of 5'}>{levels.map((_,i)=><span key={i} className={i<=current.level?'filled':''}/>)}</div><p>{levels[current.level]}</p><p className="meta">{current.rationale}</p>
        <details><summary>Evidence history</summary>{data.competency.filter(e=>e.roadmap_topic_id===t.id).map(e=><div className="progress-history" key={e.id}><strong>L{e.level} · {levels[e.level]}</strong><p>{e.rationale}</p><p className="meta">{e.created_at.slice(0,10)} · {e.attempt_id?'Assessment attempt':'Study session'}</p>{e.attempt_id && <a href="#review/assessments">Assessment history</a>}{e.session_id && <a href="#learn">Study history</a>}</div>)}</details>
      </article>})}
    </section>
  </div>
}
function Mistakes({context,data,saved}: View) {
  return <div className="progress-layout"><section className="progress-intro"><h2>Correct the cause</h2><p>Record what went wrong, why it happened, and what you'll practice before reassessing.</p></section><section className="panel"><h2>Mistake journal</h2>
    {topicOptions(data).length ? <EntryForm context={context} saved={saved} target="record_learning_mistake" rpc map={rpcMap} title="Log a mistake" fields={[select('topic','Topic',topicOptions(data)),select('attempt','Related assessment',attemptOptions(data),true),field('summary','Mistake',1000),field('root_cause','Root cause',2000),field('action','Corrective action',2000),date('reassess_on','Reassess on',true)]}/> : <Empty>Add a roadmap topic first.</Empty>}
    {!data.mistakes.length && <Empty>No mistakes recorded.</Empty>}
    {data.mistakes.map(m=>{const history=data.mistakeUpdates.filter(u=>u.mistake_id===m.id);return <article className="progress-record" key={m.id}><p className="meta">{topicTitle(data,m.roadmap_topic_id)}</p><div className="progress-heading"><h3>{m.summary}</h3><span className="progress-state">{history[0]?.state ?? 'open'}</span></div><dl className="progress-description"><dt>Root cause</dt><dd>{m.root_cause}</dd><dt>Corrective action</dt><dd>{m.corrective_action}</dd>{m.reassess_on && <><dt>Reassess on</dt><dd>{m.reassess_on}</dd></>}</dl>
      <EntryForm context={context} saved={saved} title="Record correction / reassessment" target="mistake_updates" map={v=>({...v,mistake_id:m.id})} fields={[select('state','State',options(['open','corrective practice','reassessment','resolved'])),field('evidence','What changed? Include reassessment evidence.')]}/>
      {!!history.length && <details><summary>Correction history ({history.length})</summary>{history.map(u=><div className="progress-history" key={u.id}><strong>{u.state}</strong><p>{u.evidence}</p><p className="meta">{u.created_at.slice(0,10)}</p></div>)}</details>}
    </article>})}</section></div>
}
function Projects({context,data,saved}: View) {
  return <div className="progress-layout"><section className="progress-intro"><h2>Build a portfolio you can explain</h2><p>Define the problem and success criteria, then record what you shipped and link to real evidence.</p></section><section className="panel"><h2>Projects <span className="meta">{data.projects.length}</span></h2>
    <EntryForm context={context} saved={saved} title="New project" target="portfolio_projects" fields={[text('title','Project name'),field('problem','Problem statement'),field('success_criteria','Success criteria'),url('repository_url','Repository or project URL')]}/>
    {!data.projects.length && <Empty>No projects yet. Start with one problem you can demonstrate.</Empty>}
    {data.projects.map(p=>{const history=data.projectUpdates.filter(u=>u.project_id===p.id);return <article className="progress-record" key={p.id}><div className="progress-heading"><h3>{p.title}</h3><span className="progress-state">{history[0]?.state ?? 'planned'}</span></div><p className="progress-copy">{p.problem}</p><dl className="progress-description"><dt>Success criteria</dt><dd>{p.success_criteria}</dd>{history[0] && <><dt>Latest milestone</dt><dd>{history[0].milestone}{history[0].due_on && ' · due '+history[0].due_on}</dd></>}</dl><SafeLink value={p.repository_url} label="Open repository"/>
      <EntryForm context={context} saved={saved} title="Record milestone" target="project_updates" map={v=>({...v,project_id:p.id})} fields={[select('state','Project state',options(['planned','active','paused','completed','archived'])),text('milestone','Milestone',500),field('details','What was built, tested or learned?'),url('evidence_url','Evidence link'),date('due_on','Target date',true)]}/>
      {!!history.length && <details><summary>Milestone history ({history.length})</summary>{history.map(u=><div className="progress-history" key={u.id}><strong>{u.milestone} · {u.state}</strong><p>{u.details}</p><SafeLink value={u.evidence_url} label="View evidence"/><p className="meta">{u.created_at.slice(0,10)}{u.due_on && ' · due '+u.due_on}</p></div>)}</details>}
    </article>})}</section></div>
}
function Career({context,data,saved}: View) {
  const interviews=context.route==='career/interviews'
  const stages=['saved','applied','screening','interview','offer','rejected','withdrawn']
  const followups=data.applications.filter(a=>{const u=data.applicationUpdates.find(u=>u.application_id===a.id);return u?.follow_up_on && data.today && u.follow_up_on<=data.today && !['rejected','withdrawn','offer'].includes(u.stage)})
  if(interviews) return <section className="panel"><h2>Interview practice</h2><EntryForm context={context} saved={saved} title="Log practice or interview" target="interview_records" fields={[
    select('application_id','Related application',data.applications.map(a=>({value:a.id,label:a.company+' · '+a.role})),true),date('practiced_on','Date',false,data.today??undefined),text('area','Area or skill'),field('question','Question'),field('response','Your answer'),field('feedback','Feedback / self-review'),field('next_practice','What to practice next',1000)
  ]}/>{!data.interviews.length && <Empty>No interview records yet.</Empty>}{data.interviews.map(i=><article key={i.id} className="progress-record"><p className="meta">{i.practiced_on} · {i.area}</p><h3>{i.question}</h3><dl className="progress-description"><dt>Response</dt><dd>{i.response}</dd><dt>Feedback</dt><dd>{i.feedback}</dd><dt>Next practice</dt><dd>{i.next_practice}</dd></dl></article>)}</section>
  return <div className="progress-layout">
    <div className="progress-metrics">{[{label:'Tracked roles',value:data.applications.length},{label:'Follow-ups due',value:data.today?followups.length:'—'},{label:'Offers',value:data.applications.filter(a=>data.applicationUpdates.find(u=>u.application_id===a.id)?.stage==='offer').length}].map(m=><div className="panel" key={m.label}><span>{m.label}</span><strong>{m.value}</strong></div>)}</div>
    <section className="panel"><h2>Application tracker</h2><EntryForm context={context} saved={saved} title="Save a role" target="job_applications" fields={[text('company','Company'),text('role','Role'),text('location','Location',200,true),url('source_url','Job posting URL'),field('description','Job description',8000),field('must_have','Required skills',4000,true),field('preferred','Preferred skills',4000,true)]}/>
      {!data.applications.length && <Empty>No roles saved. Saving a role does not mark it as applied.</Empty>}
      {data.applications.map(a=>{const history=data.applicationUpdates.filter(u=>u.application_id===a.id);const current=history[0];return <article className="progress-record" key={a.id}><div className="progress-heading"><div><p className="meta">{a.company}{a.location && ' · '+a.location}</p><h3>{a.role}</h3></div><span className="progress-state">{current?.stage??'saved'}</span></div>
      {current && <p className="progress-copy">{current.next_action}{current.follow_up_on && <strong className={followups.includes(a)?'due':''}> · follow up {current.follow_up_on}</strong>}</p>}
      <SafeLink value={a.source_url} label="Original posting"/><details><summary>Description and requirements</summary><p className="progress-copy">{a.description}</p><dl className="progress-description">{a.must_have && <><dt>Required</dt><dd>{a.must_have}</dd></>}{a.preferred && <><dt>Preferred</dt><dd>{a.preferred}</dd></>}</dl></details>
      <EntryForm context={context} saved={saved} title="Update application" target="application_updates" map={v=>({...v,application_id:a.id})} fields={[select('stage','Stage',options(stages)),date('event_on','Event date',false,data.today??undefined),field('next_action','Next action',1000),date('follow_up_on','Follow-up date',true),field('feedback','Feedback',4000,true)]}/>
      {!!history.length && <details><summary>Application timeline ({history.length})</summary>{history.map(u=><div className="progress-history" key={u.id}><strong>{u.event_on} · {u.stage}</strong><p>{u.next_action}</p>{u.feedback&&<p>{u.feedback}</p>}</div>)}</details>}
      </article>})}</section></div>
}
function Insights({context,data,saved}: View) {
  const [range,setRange]=useState(7)
  if (!data.today) return <Empty>Set your timezone in <a href="#settings">Settings</a> to calculate your study period.</Empty>
  const days=dateWindow(data.today,range), values=studyTotals(days,data.tasks,data.sessions)
  const actual=values.reduce((sum,d)=>sum+d.actual,0),planned=values.reduce((sum,d)=>sum+d.planned,0)
  const max=Math.max(1,...values.map(d=>Math.max(d.actual,d.planned)))
  const open=data.mistakes.filter(m=>data.mistakeUpdates.find(u=>u.mistake_id===m.id)?.state!=='resolved')
  const due=open.filter(m=>m.reassess_on && m.reassess_on<=data.today!)
  return <div className="progress-layout"><section className="progress-intro progress-heading"><div><h2>Study and progress</h2><p>{days[0]} — {data.today}</p></div><label className="progress-range">Period <select value={range} onChange={e=>setRange(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label></section>
    <div className="progress-metrics">{[{label:'Study time logged',value:minutesLabel(actual)},{label:'Current planned time',value:minutesLabel(planned)},{label:'Open mistakes',value:open.length}].map(m=><div className="panel" key={m.label}><span>{m.label}</span><strong>{m.value}</strong></div>)}</div>
    <section className="panel"><h2>Daily study time</h2><p className="meta">Actual sessions versus tasks currently scheduled or completed. This is not a historical snapshot of earlier plans.</p><div className="chart-key"><span><i className="planned"/> Planned</span><span><i className="actual"/> Logged</span></div>
      <div className="progress-chart" role="group" aria-label="Daily planned and logged minutes">{values.map(d=><div className="chart-day" key={d.date}><span>{d.date.slice(5)}</span><div className="chart-bars"><progress className="planned" value={d.planned} max={max} aria-label={d.date+' planned: '+d.planned+' minutes'}/><progress className="actual" value={d.actual} max={max} aria-label={d.date+' logged: '+d.actual+' minutes'}/></div></div>)}</div>
      <details><summary>Daily values (minutes)</summary><table className="progress-table"><thead><tr><th>Date</th><th>Planned</th><th>Logged</th></tr></thead><tbody>{values.map(d=><tr key={d.date}><td>{d.date}</td><td>{d.planned}</td><td>{d.actual}</td></tr>)}</tbody></table></details>
    </section>
    <section className="panel"><h2>Next planning decision</h2>
      {due.length>0?<p>{due.length} mistake{due.length===1?' is':'s are'} due for reassessment. Reserve practice time before adding more new topics. <a href="#review/mistakes">Review mistakes</a>.</p>:actual<planned?<p>Logged study is below the current planned minutes. Check unfinished work and availability before increasing your plan. <a href="#plan">Open planner</a>.</p>:<p>{actual===0?'No study time is logged in this period. Plan a manageable session.':'Review your evidence before choosing the next topic.'} <a href="#plan">Open planner</a>.</p>}
      <p className="meta">Suggestions use saved records; they never reschedule tasks automatically.</p>
    </section>
    <section className="panel"><h2>Weekly or monthly review</h2><EntryForm key={range} context={context} saved={saved} title="Record period review" target="period_reviews" fields={[date('period_start','Start',false,days[0]),date('period_end','End',false,data.today),field('reflection','What worked?'),field('blockers','What got in the way?'),text('priority_one','Next priority',500),text('priority_two','Second priority',500,true),text('priority_three','Third priority',500,true)]}/>
      {!data.periods.length && <Empty>No period reviews recorded.</Empty>}{data.periods.map(p=><article key={p.id} className="progress-record"><h3>{p.period_start} — {p.period_end}</h3><dl className="progress-description"><dt>Reflection</dt><dd>{p.reflection}</dd><dt>Blockers</dt><dd>{p.blockers}</dd><dt>Priorities</dt><dd>{[p.priority_one,p.priority_two,p.priority_three].filter(Boolean).join(' · ')}</dd></dl></article>)}
    </section>
  </div>
}
export default function ProgressWorkspace(context: Context) {
  const {client,userId}=context
  const route = context.route.startsWith('insights') ? 'insights' : context.route
  const [result,setResult]=useState<{data?:Progress;error?:boolean}>({})
  const [revision,setRevision]=useState(0)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    const controller=new AbortController()
    loadProgress({client,userId,route},controller.signal).then(data=>{if(!controller.signal.aborted){setResult({data});setLoading(false)}}).catch(()=>{if(!controller.signal.aborted){setResult({error:true});setLoading(false)}})
    return ()=>controller.abort()
  },[client,userId,route,revision])
  const saved=()=>{setRevision(n=>n+1);setLoading(true)}
  if(result.error) return <section className="panel"><h2>Workspace unavailable</h2><p>The upgrade may not be installed, or the connection failed. Existing records have not been changed by this read.</p><button className="button" onClick={saved}>Retry</button></section>
  if(!result.data) return <p role="status">Loading workspace…</p>
  const props={context,data:result.data,saved}
  return <><p className="sr-only" role="status">{loading?'Refreshing records…':'Records loaded.'}</p>
    {route==='review/practice'?<Practice {...props}/>:route==='review/assessments'?<Assessments {...props}/>:route==='review/competency'?<Competency {...props}/>:route==='review/mistakes'?<Mistakes {...props}/>:route.startsWith('build')?<Projects {...props}/>:route.startsWith('career')?<Career {...props}/>:<Insights {...props}/>}
  </>
}
