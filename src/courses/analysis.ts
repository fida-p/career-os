import {latest,type EventRow} from '../progress/model.ts'
export type Weight=EventRow&{activity_id:string;weight:number;rationale:string}
export type Check=EventRow&{opportunity_id:string;checked_on:string;verification:string;learning_cost:string|null;certificate_cost:string|null;exam_cost:string|null;deadline:string|null;source_url:string;notes:string}
export function weightedProgress(activities:{id:string;required:boolean}[],completed:{activity_id:string}[],weights:Weight[],known:boolean){
 const required=activities.filter(a=>a.required)
 if(!known||!required.length)return null
 const done=new Set(completed.map(c=>c.activity_id))
 const values=required.map(a=>({id:a.id,weight:latest(weights,w=>w.activity_id===a.id)?.weight??1}))
 const total=values.reduce((sum,v)=>sum+v.weight,0)
 const earned=values.filter(v=>done.has(v.id)).reduce((sum,v)=>sum+v.weight,0)
 return {earned,total,percent:Math.round(100*earned/total)}
}
export function coverageFor(topicId:string,mappings:{roadmap_topic_id:string;version_id:string;activity_id:string|null}[],completions:{activity_id:string}[]){
 const maps=mappings.filter(m=>m.roadmap_topic_id===topicId)
 const mapped=[...new Set(maps.flatMap(m=>m.activity_id?[m.activity_id]:[]))]
 const done=new Set(completions.map(c=>c.activity_id))
 return {versions:[...new Set(maps.map(m=>m.version_id))],mapped:mapped.length,completed:mapped.filter(a=>done.has(a)).length}
}
