import type {Context} from '../learning/data.ts'
import type {EventRow} from '../progress/model.ts'
import type {SkillTopic,SkillEvidence,SkillLink} from './model.ts'
import {ownerRows} from '../rows.ts'
import {newest} from '../progress/model.ts'
import {localDate} from '../capacityData.ts'

export type Artifact=EventRow&{project_id:string;kind:string;title:string;details:string;outcome:string;evidence_url:string|null;provenance:string;roadmap_topic_id:string|null}
export type Credential=EventRow&{title:string;issuer:string;kind:string;course_version_id:string|null;roadmap_topic_id:string|null}
export type CredentialEvent=EventRow&{credential_id:string;state:string;event_on:string;expires_on:string|null;verification:string;evidence_url:string|null;notes:string}
export type Growth=EventRow&{title:string;starts_on:string;ends_on:string;goals:string;workplace_context:string|null}
export type GrowthEvent=EventRow&{cycle_id:string;state:string;reflection:string;next_steps:string}
export async function loadAdvanced({client,userId,route}:Context,signal:AbortSignal){
 const read=<T,>(table:string,fields:string)=>ownerRows<T>(client,userId,signal,table,fields)
 const ev=<T extends EventRow>(table:string,fields:string)=>read<T>(table,'id,created_at,'+fields).then(newest)
 const [profile,topics,versions,competency,applications,links,projects,artifacts,credentials,credentialEvents,courses,cycles,growthEvents]=await Promise.all([
  ownerRows<{timezone:string|null}>(client,userId,signal,'profiles','timezone','user_id'),
  read<SkillTopic>('roadmap_topics','id,title,version_id'),read<{id:string;title:string;version_number:number;status:string}>('roadmap_versions','id,title,version_number,status'),
  route==='career/readiness'?ev<SkillEvidence>('competency_events','roadmap_topic_id,level,rationale'):[],
  route==='career/readiness'?ev<EventRow&{company:string;role:string;must_have:string|null;preferred:string|null}>('job_applications','company,role,must_have,preferred'):[],
  route==='career/readiness'?ev<SkillLink>('application_skill_links','application_id,skill,importance,roadmap_topic_id,target_level,rationale'):[],
  route==='build/evidence'?ev<EventRow&{title:string;problem:string;success_criteria:string;repository_url:string|null}>('portfolio_projects','title,problem,success_criteria,repository_url'):[],
  route==='build/evidence'?ev<Artifact>('project_artifacts','project_id,kind,title,details,outcome,evidence_url,provenance,roadmap_topic_id'):[],
  ['learn/credentials','career/readiness'].includes(route)?ev<Credential>('credentials','title,issuer,kind,course_version_id,roadmap_topic_id'):[],
  ['learn/credentials','career/readiness'].includes(route)?ev<CredentialEvent>('credential_events','credential_id,state,event_on,expires_on,verification,evidence_url,notes'):[],
  route==='learn/credentials'?read<{id:string;title:string;version_number:number}>('course_versions','id,title,version_number'):[],
  route==='career/growth'?ev<Growth>('growth_cycles','title,starts_on,ends_on,goals,workplace_context'):[],
  route==='career/growth'?ev<GrowthEvent>('growth_events','cycle_id,state,reflection,next_steps'):[]
 ])
 if(!profile[0])throw Error('Profile unavailable')
 return {today:profile[0].timezone?localDate(profile[0].timezone):null,topics,versions,competency,applications,links,projects,artifacts,credentials,credentialEvents,courses,cycles,growthEvents}
}
export type Advanced=Awaited<ReturnType<typeof loadAdvanced>>
