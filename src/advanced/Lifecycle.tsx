import {useState,useEffect} from 'react'
import type {Context} from '../learning/data'
import {ownerRows} from '../rows'
import {newest,levels,latest,type EventRow} from '../progress/model'
import {EntryForm} from '../progress/Forms'
import {field,select,options} from '../progress/fields'
import '../progress/Progress.css'
const stages=['baseline','prerequisite check','conceptual learning','guided practice','independent implementation','practical application','evaluation','gap correction','revision','competency review','retention','advanced progression']
type Stage=EventRow&{roadmap_topic_id:string;stage:string;movement:string;rationale:string;session_id:string|null;attempt_id:string|null}
type ObjectiveEvent=EventRow&{roadmap_topic_id:string;objective_id:string;session_id:string;level:number;rationale:string}
async function load({client,userId}:Context,signal:AbortSignal){
 const read=<T,>(table:string,fields:string)=>ownerRows<T>(client,userId,signal,table,fields)
 const [topics,versions,objectives,sessions,questions,attempts,events,objectiveEvents]=await Promise.all([
 read<{id:string;title:string;version_id:string}>('roadmap_topics','id,title,version_id'),
 read<{id:string;title:string;version_number:number;status:string}>('roadmap_versions','id,title,version_number,status'),
 read<{id:string;roadmap_topic_id:string;objective_id:string;title:string;target_level:number|null}>('roadmap_objectives','id,roadmap_topic_id,objective_id,title,target_level'),
 read<{id:string;roadmap_topic_id:string|null;objective_id:string|null;studied_on:string;evidence:string|null;assistance:string;outcome:string}>('study_sessions','id,roadmap_topic_id,objective_id,studied_on,evidence,assistance,outcome'),
 read<{id:string;roadmap_topic_id:string;prompt:string}>('assessment_questions','id,roadmap_topic_id,prompt'),
 read<EventRow&{question_id:string;assistance:string;matched:boolean|null}>('assessment_attempts','id,created_at,question_id,assistance,matched'),
 read<Stage>('learning_stage_events','id,created_at,roadmap_topic_id,stage,movement,rationale,session_id,attempt_id'),
 read<ObjectiveEvent>('objective_competency_events','id,created_at,roadmap_topic_id,objective_id,session_id,level,rationale')
 ])
 return {topics:topics.filter(t=>versions.some(v=>v.id===t.version_id&&v.status==='published')),versions,objectives,sessions,questions,attempts,events:newest(events),objectiveEvents:newest(objectiveEvents)}
}
type Data=Awaited<ReturnType<typeof load>>
export default function Lifecycle(context:Context){
 const {client,userId,route}=context
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[revision,setRevision]=useState(0),[selected,setSelected]=useState('')
 const saved=()=>setRevision(n=>n+1)
 useEffect(()=>{const c=new AbortController();void load({client,userId,route},c.signal).then(v=>{if(!c.signal.aborted){setData(v);setError(false)}}).catch(()=>{if(!c.signal.aborted)setError(true)});return()=>c.abort()},[client,userId,route,revision])
 if(error)return <section className="panel"><p role="alert">Lifecycle records could not load.</p><button className="button" onClick={saved}>Retry</button></section>
 if(!data)return <p role="status">Loading lifecycle…</p>
 const topic=data.topics.find(t=>t.id===selected)
 const sessions=data.sessions.filter(s=>s.roadmap_topic_id===topic?.id)
 const attempts=data.attempts.filter(a=>data.questions.some(q=>q.id===a.question_id&&q.roadmap_topic_id===topic?.id))
 const current=topic?latest(data.events,e=>e.roadmap_topic_id===topic.id):undefined
 return <div className="progress-layout"><section className="progress-intro"><h2>Learning lifecycle and objective evidence</h2><p>Progression and re-entry are explicit decisions. A diagnostic skip requires an independent passing assessment; neither a stage transition nor course completion promotes competency.</p></section>
 <section className="panel"><label htmlFor="lifecycle-topic">Topic</label><select id="lifecycle-topic" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a published topic</option>{data.topics.map(t=><option key={t.id} value={t.id}>{t.title} · {data.versions.find(v=>v.id===t.version_id)?.title} v{data.versions.find(v=>v.id===t.version_id)?.version_number}</option>)}</select>
 {topic&&<div key={topic.id}><h2>{topic.title}</h2><p>Current recorded stage: <strong>{current?.stage??'Not recorded'}</strong></p>
 <EntryForm context={context} saved={saved} target="record_learning_stage" rpc title="Record stage decision" map={v=>({p_topic:topic.id,p_stage:v.stage,p_movement:v.movement,p_session:v.session,p_attempt:v.attempt,p_rationale:v.rationale})} fields={[select('stage','Stage',options(stages)),select('movement','Movement',options(['progression','diagnostic skip','re-entry'])),select('session','Study session (choose one source)',sessions.map(s=>({value:s.id,label:s.studied_on+' · '+s.outcome})),true),select('attempt','Assessment attempt (choose one source)',attempts.map(a=>({value:a.id,label:data.questions.find(q=>q.id===a.question_id)?.prompt+' · '+a.assistance+' · '+a.created_at.slice(0,10)})),true),field('rationale','Evidence and reasoning')]}/>
 {data.events.filter(e=>e.roadmap_topic_id===topic.id).map(e=><div key={e.id} className="progress-history"><strong>{e.stage} · {e.movement}</strong><p>{e.rationale}</p></div>)}
 <h2>Objectives</h2>{data.objectives.filter(o=>o.roadmap_topic_id===topic.id).map(o=>{const evidence=sessions.filter(s=>s.objective_id===o.objective_id&&s.evidence?.trim());const history=data.objectiveEvents.filter(e=>e.roadmap_topic_id===topic.id&&e.objective_id===o.objective_id);return <article className="progress-record" key={o.id}><h3>{o.title}</h3><p>Target: {o.target_level===null?'Not set':'L'+o.target_level} · Recorded: {history[0]?'L'+history[0].level:'Unassessed'}</p>
 {evidence.length?<EntryForm context={context} saved={saved} target="record_objective_competency" rpc title="Record objective competency" map={v=>({p_topic:topic.id,p_objective:o.objective_id,p_level:Number(v.level),p_session:v.session,p_rationale:v.rationale})} fields={[select('level','Level',levels.map((label,i)=>({value:String(i),label:'L'+i+' · '+label}))),select('session','Matching study evidence',evidence.map(s=>({value:s.id,label:s.studied_on+' · '+s.assistance+' · '+s.outcome}))),field('rationale','Explain the level decision')]}/>:<p className="muted">Log a session linked to this objective with evidence in <a href={'#learn/topic/'+topic.id}>Learn</a> first.</p>}
 {history.map(e=><p className="progress-history" key={e.id}>L{e.level} · {e.rationale}</p>)}</article>})}
 </div>}</section></div>
}
