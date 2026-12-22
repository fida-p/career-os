import {latest,type EventRow} from '../progress/model.ts'

export type SkillLink = EventRow & {application_id:string;skill:string;importance:'required'|'preferred';roadmap_topic_id:string|null;target_level:number;rationale:string}
export type SkillTopic = {id:string;title:string;version_id:string}
export type SkillEvidence = EventRow & {roadmap_topic_id:string;level:number;rationale:string}
export function normalized(value:string){return value.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,' ')}
export function requirements(required:string|null,preferred:string|null){
  const list=(value:string|null)=>[...new Map((value??'').split(/[\n;,]+/).map(s=>s.trim()).filter(Boolean).map(s=>[normalized(s),s])).values()]
  const must=list(required)
  return [...must.map(skill=>({skill,importance:'required' as const})),...list(preferred).filter(s=>!must.some(r=>normalized(r)===normalized(s))).map(skill=>({skill,importance:'preferred' as const}))]
}
export function skillReadiness(skill:string,importance:string,links:SkillLink[],topics:SkillTopic[],evidence:SkillEvidence[]){
  const link=latest(links,l=>normalized(l.skill)===normalized(skill)&&l.importance===importance)
  const suggestions=topics.filter(t=>normalized(t.title)===normalized(skill))
  const topic=topics.find(t=>t.id===link?.roadmap_topic_id)
  const current=topic?latest(evidence,e=>e.roadmap_topic_id===topic.id):undefined
  const status=!link||!topic?'Unmapped':!current?'Unassessed':current.level>=link.target_level?'Recorded evidence meets target':'Evidence gap'
  return {link,topic,current,suggestions,status}
}
export function credentialState(events: (EventRow&{state:string;expires_on:string|null;verification:string})[],today:string|null){
  const current=latest(events,()=>true)
  if(!current)return 'Planned'
  if(current.state==='issued'&&today&&current.expires_on&&current.expires_on<today)return 'Expired'
  return current.state
}
export function safePortfolio(project:{title:string;problem:string;success_criteria:string;repository_url:string|null},artifacts:{title:string;kind:string;details:string;outcome:string;evidence_url:string|null;provenance:string}[]){
  const verified=artifacts.filter(a=>a.outcome==='verified'&&a.evidence_url&&/^https?:\/\//i.test(a.evidence_url))
  return [
    project.title,
    'Problem: '+project.problem,
    'Success criteria: '+project.success_criteria,
    ...(project.repository_url?['Repository: '+project.repository_url]:[]),
    ...(verified.length?['Owner-recorded verification (not independently audited):',...verified.map(a=>'- '+a.kind+': '+a.title+' ('+a.provenance+') — '+a.details+' · '+a.evidence_url)]:['No verified artifacts recorded yet.']),
  ].join('\n')
}
