import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evaluateExpression,runCases} from '../src/advanced/expression.ts'
import {requirements,skillReadiness,credentialState,safePortfolio} from '../src/advanced/model.ts'
test('bounded local tests support actual arithmetic, array functions and logic',()=>{
 assert.equal(evaluateExpression('sum(x) / len(x)',{x:[1,2,3]}),2)
 assert.equal(evaluateExpression('x > 2 && x <= 5',{x:4}),true)
 assert.deepEqual(runCases('x*2','[{"inputs":{"x":4},"expected":8}]'),[{case:1,expected:8,actual:8,passed:true}])
})
test('expression evaluator rejects arbitrary code, unsafe property access, oversized input, invalid arithmetic',()=>{
 for(const s of ['fetch(x)','x.constructor','x = 1','while(true)','1/0','at(x,99)','a'.repeat(1001)])assert.throws(()=>evaluateExpression(s,{x:[1,2]}))
 assert.throws(()=>evaluateExpression('a+1',Object.create({a:2})))
})
test('role comparison never equates an unmapped or unassessed topic with a met requirement',()=>{
 const topics=[{id:'a',title:'SQL',version_id:'v'}]
 assert.equal(skillReadiness('sql','required',[],topics,[]).status,'Unmapped')
 const link={id:'l',created_at:'2026-12-22',application_id:'a',skill:'SQL',importance:'required',roadmap_topic_id:'a',target_level:3,rationale:'required'}
 assert.equal(skillReadiness('SQL','required',[link],topics,[]).status,'Unassessed')
 assert.equal(skillReadiness('SQL','required',[link],topics,[{id:'e',created_at:'2026-12-22',roadmap_topic_id:'a',level:2,rationale:'practice'}]).status,'Evidence gap')
 assert.equal(skillReadiness('SQL','required',[link],topics,[{id:'e',created_at:'2026-12-22',roadmap_topic_id:'a',level:3,rationale:'practice'}]).status,'Recorded evidence meets target')
 assert.deepEqual(requirements('SQL, Python','sql;Excel').map(r=>r.skill),['SQL','Python','Excel'])
})
test('credential expiry and verified portfolio note boundaries are explicit',()=>{
 assert.equal(credentialState([],null),'Planned')
 assert.equal(credentialState([{id:'c',created_at:'2026-01-01',state:'issued',expires_on:'2026-11-01',verification:'unverified'}],'2026-12-01'),'Expired')
 const summary=safePortfolio({title:'Project',problem:'Real problem',success_criteria:'Test',repository_url:null},[{title:'Failed deployment',kind:'deployment',details:'broken',outcome:'failed',evidence_url:'https://example.invalid',provenance:'guided'}])
 assert.ok(!summary.includes('Failed deployment'));assert.ok(summary.includes('No verified artifacts'))
})
import {weightedProgress,coverageFor} from '../src/courses/analysis.ts'
test('weighted progress distinguishes required count, optional completion and unknown structure',()=>{
 const lessons=[{id:'a',required:true},{id:'b',required:true},{id:'c',required:false}]
 assert.equal(weightedProgress(lessons,[{activity_id:'a'},{activity_id:'c'}],[{id:'w',created_at:'2026-01-01',activity_id:'b',weight:3,rationale:'larger'}],true).percent,25)
 assert.equal(weightedProgress(lessons,[],[],false),null)
 assert.deepEqual(coverageFor('t',[{version_id:'v',activity_id:'a',roadmap_topic_id:'t'},{version_id:'v',activity_id:'a',roadmap_topic_id:'t'}],[{activity_id:'a'},{activity_id:'a'}]),{versions:['v'],mapped:1,completed:1})
})
