import {useState} from 'react'
import {EntryForm} from '../progress/Forms.tsx'
import {field,select,options} from '../progress/fields.ts'
import type {Progress} from '../progress/data.ts'
import type {Context} from '../learning/data.ts'
import {runCases} from './expression.ts'
import './Advanced.css'
export default function Practice({context,data,saved}:{context:Context;data:Progress;saved:()=>void}){
 const [expression,setExpression]=useState('')
 const [cases,setCases]=useState('[\n  {"inputs":{"x":2,"y":3},"expected":5}\n]')
 const [result,setResult]=useState<{expression:string;cases:string;results:ReturnType<typeof runCases>}|null>(null)
 const [error,setError]=useState('')
 function run(){
  setResult(null);setError('')
  try{setResult({expression,cases,results:runCases(expression,cases)})}catch(e){setError(e instanceof Error?e.message:'Invalid test case.')}
 }
 const report=result?'Expression: '+result.expression+'\nCases: '+result.cases+'\nResults: '+JSON.stringify(result.results):''
 return <div className="progress-layout"><section className="progress-intro"><h2>Local coding practice</h2><p>Write a bounded numeric or logic expression and test it against your own cases. The lightweight interpreter does not execute arbitrary JavaScript or access the network. Full programs can be submitted as rubric answers in Assessments.</p></section>
 <section className="panel"><form className="progress-form" onSubmit={e=>{e.preventDefault();run()}}>
 <fieldset><label>Expression<input value={expression} onChange={e=>{setExpression(e.target.value);setResult(null)}} placeholder="x + y" maxLength={1000} required/></label>
 <label>JSON test cases<textarea rows={7} maxLength={12000} value={cases} onChange={e=>{setCases(e.target.value);setResult(null)}} required/></label>
 <p className="muted">Supports input variables, arithmetic, comparisons, boolean logic and len, sum, min, max, at, abs, floor, ceil, round. Both sides of boolean operators are evaluated. Test cases are local, self-authored examples—not hidden assessment tests.</p><button className="button primary">Run cases</button></fieldset></form>
 {error&&<p role="alert">{error}</p>}
 {result&&<section><h3>{result.results.filter(r=>r.passed).length} of {result.results.length} local tests passed</h3><table className="progress-table"><thead><tr><th>Case</th><th>Expected</th><th>Actual</th><th>Result</th></tr></thead><tbody>{result.results.map(r=><tr key={r.case}><td>{r.case}</td><td>{JSON.stringify(r.expected)}</td><td>{JSON.stringify(r.actual)}</td><td>{r.passed?'Pass':'Fail'}</td></tr>)}</tbody></table>
 {data.questions.some(q=>q.grading==='rubric')&&report.length<=4000?<EntryForm key={report} context={context} saved={saved} target="submit_assessment_attempt" rpc title="Save local result as rubric attempt" map={v=>({p_question:v.question,p_answer:v.answer,p_assistance:v.assistance})} fields={[select('question','Rubric question',data.questions.filter(q=>q.grading==='rubric').map(q=>({value:q.id,label:q.prompt}))),{...field('answer','Submission and test evidence'),initial:report},select('assistance','Assistance',options(['independent','assisted']))]}/>:<p>To persist the results, create a rubric question in <a href="#review/assessments">Assessments</a> first, or record them in a <a href="#learn">study session</a>. A submission must fit within 4,000 characters.</p>}
 </section>}
 </section></div>
}
