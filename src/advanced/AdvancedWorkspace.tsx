import {useState,useEffect} from 'react'
import type {Context} from '../learning/data.ts'
import {EntryForm} from '../progress/Forms.tsx'
import {field,select,options,date} from '../progress/fields.ts'
import {levels,latest} from '../progress/model.ts'
import {resourceHref} from '../learning/data.ts'
import {shiftDate} from '../planner/model.ts'
import {loadAdvanced,type Advanced} from './data.ts'
import {requirements,skillReadiness,credentialState,safePortfolio} from './model.ts'
import '../progress/Progress.css'
import './Advanced.css'
type View={context:Context;data:Advanced;saved:()=>void}
const text=(key:string,label:string,max=200,optional=false)=>({key,label,max,optional,type:'text' as const})
const url=(key:string,label:string)=>({key,label,max:2048,optional:true,type:'url' as const})
function topicOptions(data:Advanced){return data.topics.filter(t=>data.versions.some(v=>v.id===t.version_id&&v.status==='published')).map(t=>{const v=data.versions.find(v=>v.id===t.version_id);return {value:t.id,label:t.title+' · '+v?.title+' v'+v?.version_number}})}
function Link({value,label}:{value:string|null;label:string}){const href=value?resourceHref(value):null;return href?<a href={href} target="_blank" rel="noreferrer">{label}</a>:null}
function Readiness({context,data,saved}:View){
 return <div className="progress-layout"><section className="progress-intro"><h2>Role readiness</h2><p>Compare required and preferred skills from saved job descriptions with evidence-linked self-assessments. Exact title matches are suggestions only; confirm the mapping and target yourself. Unmapped and unassessed skills are not scored as mastered.</p></section>
 {data.applications.length===0&&<section className="panel"><p>Save a real role and its requirements in <a href="#career">Applications</a> first.</p></section>}
 {data.applications.map(a=>{const links=data.links.filter(l=>l.application_id===a.id);const list=requirements(a.must_have,a.preferred);const mapped=list.map(r=>({...r,...skillReadiness(r.skill,r.importance,links,data.topics,data.competency)}));return <section key={a.id} className="panel"><h2>{a.role} · {a.company}</h2>
 <p className="meta">{mapped.filter(r=>r.importance==='required'&&r.status==='Recorded evidence meets target').length} of {mapped.filter(r=>r.importance==='required').length} recorded required skills meet their selected target. This is not a hiring probability.</p>
 {!mapped.length&&<p>No specific skill requirements saved for this role.</p>}
 {mapped.map(r=><article className="progress-record" key={r.importance+r.skill}><div className="progress-heading"><h3>{r.skill} · {r.importance}</h3><span className="progress-state">{r.status}</span></div>
 {r.link&&<p>Target L{r.link.target_level} · {r.topic?.title??'No mapped topic'} · {r.current?'Recorded L'+r.current.level:'No recorded level'}</p>}
 {r.current&&<p className="meta">Evidence rationale: {r.current.rationale}</p>}
 {r.suggestions.length>0&&!r.link&&<p className="meta">Suggested topic: {r.suggestions.map(t=>t.title).join(', ')}. Verify the version before linking.</p>}
 {r.topic&&data.credentials.filter(c=>c.roadmap_topic_id===r.topic?.id).map(c=><p key={c.id} className="meta">Credential: {c.title} · {credentialState(data.credentialEvents.filter(e=>e.credential_id===c.id),data.today)} (not competency evidence)</p>)}
 <EntryForm context={context} saved={saved} target="application_skill_links" title="Confirm or revise mapping" map={v=>({...v,application_id:a.id,skill:r.skill,importance:r.importance,target_level:Number(v.target_level)})} fields={[
 {...select('roadmap_topic_id','Published topic',topicOptions(data),true),initial:r.link?.roadmap_topic_id??(r.suggestions.length===1?r.suggestions[0].id:undefined)},
 {...select('target_level','Required level',levels.slice(1).map((label,i)=>({value:String(i+1),label:'L'+(i+1)+' · '+label}))),initial:String(r.link?.target_level??3)},
 field('rationale','Why this mapping and target?',1000)]}/>
 <a href="#review/competency">Review competency evidence</a>
 </article>)}
 </section>})}</div>
}
function Portfolio({context,data,saved}:View){
 const [message,setMessage]=useState('')
 return <div className="progress-layout"><section className="progress-intro"><h2>Engineering evidence</h2><p>Record architecture, implementation, tests, deployments and documentation separately. Verification is owner-recorded and requires a source link; a failed test is not a deployment.</p></section>
 {!data.projects.length&&<section className="panel"><p>First <a href="#build">create a project</a>.</p></section>}
 {data.projects.map(p=>{const artifacts=data.artifacts.filter(a=>a.project_id===p.id);const summary=safePortfolio(p,artifacts);return <section className="panel" key={p.id}><h2>{p.title}</h2><EntryForm context={context} saved={saved} target="project_artifacts" title="Record engineering artifact" map={v=>({...v,project_id:p.id})} fields={[select('kind','Artifact type',options(['architecture','implementation','test','deployment','documentation','demo'])),text('title','Artifact title'),field('details','What was done, and how was it checked?'),select('outcome','Outcome',options(['planned','in progress','verified','failed'])),url('evidence_url','Evidence URL (required when verified)'),select('provenance','Contribution',options(['independent','guided','collaborative'])),select('roadmap_topic_id','Related topic',topicOptions(data),true)]}/>
 {artifacts.map(a=><article key={a.id} className="progress-record"><div className="progress-heading"><h3>{a.title}</h3><span className="progress-state">{a.outcome}</span></div><p className="meta">{a.kind} · {a.provenance}</p><p>{a.details}</p><Link value={a.evidence_url} label="Open evidence"/></article>)}
 <details><summary>Evidence-linked portfolio / résumé notes</summary><p className="meta">Only owner-verified artifacts with an evidence link appear in the evidence section. Check all claims before using the text.</p><pre className="summary-preview">{summary}</pre><button className="button" onClick={()=>{void navigator.clipboard.writeText(summary).then(()=>setMessage('Copied portfolio notes.'),()=>setMessage('Copy was not available; select and copy the text manually.'))}}>Copy notes</button><p role="status">{message}</p></details>
 </section>})}</div>
}
function Credentials({context,data,saved}:View){
 return <div className="progress-layout"><section className="progress-intro"><h2>Credentials and certification</h2><p>Track exams, actual issuance, renewal and source checks separately. A certificate does not update competency.</p></section><section className="panel"><EntryForm context={context} saved={saved} title="Add credential" target="credentials" fields={[text('title','Credential title'),text('issuer','Issuer'),select('kind','Type',options(['course certificate','professional certification','badge','degree','other'])),select('course_version_id','Course version',data.courses.map(c=>({value:c.id,label:c.title+' v'+c.version_number})),true),select('roadmap_topic_id','Related topic',topicOptions(data),true)]}/>
 {!data.credentials.length&&<p className="muted">No credentials yet.</p>}
 {data.credentials.map(c=>{const events=data.credentialEvents.filter(e=>e.credential_id===c.id);const current=latest(events,()=>true);return <article key={c.id} className="progress-record"><div className="progress-heading"><div><h3>{c.title}</h3><p className="meta">{c.issuer} · {c.kind}</p></div><span className="progress-state">{credentialState(events,data.today)}</span></div>
 {current&&<p>{current.verification}{current.expires_on?' · expiry '+current.expires_on:''}</p>}<EntryForm context={context} saved={saved} title="Record exam, issuance or renewal" target="credential_events" map={v=>({...v,credential_id:c.id})} fields={[select('state','State',options(['planned','exam scheduled','exam passed','issued','expired','revoked'])),date('event_on','Event date',false,data.today??undefined),date('expires_on','Expiry / renewal date',true),select('verification','Source status',options(['unverified','owner checked issuer'])),url('evidence_url','Issuer verification link'),field('notes','Details or next preparation steps')]}/>
 {events.map(e=><div className="progress-history" key={e.id}><p><strong>{e.state}</strong> · {e.event_on} · {e.verification}</p><p>{e.notes}</p><Link value={e.evidence_url} label="Issuer source"/></div>)}</article>})}
 </section></div>
}
function Growth({context,data,saved}:View){
 return <div className="progress-layout"><section className="progress-intro"><h2>Professional development cycles</h2><p>Set a sustainable 90-day goal and retain its reflection history. Adjust actual study availability separately in <a href="#settings">Settings</a>. Do not store confidential employer information.</p></section><section className="panel"><EntryForm context={context} saved={saved} target="growth_cycles" title="Start a growth cycle" fields={[text('title','Cycle name'),date('starts_on','Start date',false,data.today??undefined),date('ends_on','End date',false,data.today?shiftDate(data.today,89):undefined),field('goals','Measurable goals and success criteria'),field('workplace_context','Non-confidential workplace context',2000,true)]}/>
 {data.cycles.map(c=>{const events=data.growthEvents.filter(e=>e.cycle_id===c.id);return <article className="progress-record" key={c.id}><div className="progress-heading"><h3>{c.title}</h3><span className="progress-state">{events[0]?.state??'active'}</span></div><p className="meta">{c.starts_on} — {c.ends_on}</p><p>{c.goals}</p>{c.workplace_context&&<p>{c.workplace_context}</p>}<EntryForm context={context} saved={saved} target="growth_events" title="Record cycle reflection" map={v=>({...v,cycle_id:c.id})} fields={[select('state','Status',options(['active','paused','completed','archived'])),field('reflection','What was achieved or blocked?'),field('next_steps','Next steps')]}/>{events.map(e=><div className="progress-history" key={e.id}><strong>{e.state}</strong><p>{e.reflection}</p><p>{e.next_steps}</p></div>)}</article>})}</section></div>
}
export default function AdvancedWorkspace(context:Context){
 const {client,userId,route}=context
 const [result,setResult]=useState<Advanced|null>(null)
 const [error,setError]=useState(false)
 const [revision,setRevision]=useState(0)
 const saved=()=>setRevision(v=>v+1)
 useEffect(()=>{const controller=new AbortController();void loadAdvanced({client,userId,route},controller.signal).then(value=>{if(!controller.signal.aborted){setResult(value);setError(false)}}).catch(()=>{if(!controller.signal.aborted)setError(true)});return()=>controller.abort()},[client,userId,route,revision])
 if(error)return <section className="panel"><p role="alert">Could not load records. Check connection or upgrade status.</p><button className="button" onClick={saved}>Retry</button></section>
 if(!result)return <p role="status">Loading workspace…</p>
 const props={context,data:result,saved}
 return route==='career/readiness'?<Readiness {...props}/>:route==='build/evidence'?<Portfolio {...props}/>:route==='learn/credentials'?<Credentials {...props}/>:<Growth {...props}/>
}
