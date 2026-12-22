// Bounded expression interpreter: no eval, member access, assignment, loops,
// dynamic imports, browser APIs, or arbitrary JavaScript execution.
type Value=number|boolean|string|number[]
const operators:Record<string,number>={'||':1,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6}
function number(v:Value):number {if(typeof v!=='number'||!Number.isFinite(v))throw Error('A finite number is required.');return v}
function bool(v:Value):boolean {if(typeof v!=='boolean')throw Error('A boolean is required.');return v}
function arr(v:Value):number[]{if(!Array.isArray(v)||v.some(n=>!Number.isFinite(n)))throw Error('A numeric array is required.');return v}
function finite(v:number){if(!Number.isFinite(v))throw Error('Result is not finite.');return v}
function apply(name:string,args:Value[]):Value {
 if(name==='len'&&args.length===1){const a=args[0];if(typeof a==='string'||Array.isArray(a))return a.length;throw Error('len requires text or an array.')}
 if(name==='sum'&&args.length===1)return finite(arr(args[0]).reduce((a,b)=>a+b,0))
 if((name==='min'||name==='max')&&args.length===1){const list=arr(args[0]);if(!list.length)throw Error('Array cannot be empty.');return name==='min'?Math.min(...list):Math.max(...list)}
 if(name==='at'&&args.length===2){const list=arr(args[0]),i=number(args[1]);if(!Number.isInteger(i)||i<0||i>=list.length)throw Error('Index outside array.');return list[i]}
 if(args.length===1&&['abs','floor','ceil','round'].includes(name)){const x=number(args[0]);return {abs:Math.abs,floor:Math.floor,ceil:Math.ceil,round:Math.round}[name]!(x)}
 throw Error('Unknown function or wrong argument count: '+name)
}
function binary(op:string,a:Value,b:Value):Value{
 if(op==='&&')return bool(a)&&bool(b)
 if(op==='||')return bool(a)||bool(b)
 if(op==='=='||op==='!='){if(Array.isArray(a)||Array.isArray(b))throw Error('Compare individual array values.');return op==='=='?a===b:a!==b}
 const x=number(a),y=number(b)
 switch(op){case '+':return finite(x+y);case '-':return finite(x-y);case '*':return finite(x*y);case '/':return finite(x/y);case '%':return finite(x%y);case '<':return x<y;case '>':return x>y;case '<=':return x<=y;case '>=':return x>=y}
 throw Error('Unsupported operator')
}
function validValue(value:unknown):value is Value{
 return typeof value==='boolean'||typeof value==='string'&&value.length<=1000||typeof value==='number'&&Number.isFinite(value)||Array.isArray(value)&&value.length<=200&&value.every(v=>typeof v==='number'&&Number.isFinite(v))
}
export function evaluateExpression(source:string,variables:Record<string,unknown>):Value{
 if(source.length>1000||!source.trim())throw Error('Use an expression of 1–1000 characters.')
 const tokens:string[]=[]
 const regex=/\s*(\d+(?:\.\d+)?|[A-Za-z_][A-Za-z_0-9]*|\|\||&&|==|!=|<=|>=|[+\-*/%<>()!,])/y
 let pos=0
 while(pos<source.trimEnd().length){regex.lastIndex=pos;const m=regex.exec(source);if(!m)throw Error('Unsupported syntax near position '+(pos+1)+'.');tokens.push(m[1]);pos=regex.lastIndex;if(tokens.length>200)throw Error('Expression is too complex.')}
 let i=0
 function parse(min:number,depth:number):Value{
  if(depth>24)throw Error('Expression is too deeply nested.')
  const token=tokens[i++];let left:Value
  if(token==='-'||token==='+'||token==='!'){const v=parse(7,depth+1);left=token==='!'?!bool(v):token==='-'?-number(v):number(v)}
  else if(token==='('){left=parse(1,depth+1);if(tokens[i++]!==')')throw Error('Missing closing parenthesis.')}
  else if(token&&/^\d/.test(token))left=finite(Number(token))
  else if(token==='true'||token==='false')left=token==='true'
  else if(token&&/^[A-Za-z_]/.test(token)){
   if(tokens[i]==='('){i++;const args:Value[]=[];if(tokens[i]!==')'){do{args.push(parse(1,depth+1))}while(tokens[i]===','&&++i)}if(tokens[i++]!==')')throw Error('Missing closing parenthesis.');left=apply(token,args)}
   else {if(!Object.hasOwn(variables,token)||!validValue(variables[token]))throw Error('Unknown or invalid input: '+token);left=variables[token]}
  }else throw Error('Expected a number, input name or function.')
  while(tokens[i]&&Object.hasOwn(operators,tokens[i])&&operators[tokens[i]]>=min){const op=tokens[i++];left=binary(op,left,parse(operators[op]+1,depth+1))}
  return left
 }
 const result=parse(1,0)
 if(i!==tokens.length)throw Error('Unexpected trailing input.')
 return result
}
export function runCases(expression:string,raw:string){
 if(raw.length>12000)throw Error('Case data exceeds 12,000 characters.')
 const cases:unknown=JSON.parse(raw)
 if(!Array.isArray(cases)||cases.length<1||cases.length>20)throw Error('Provide 1–20 test cases.')
 return cases.map((c,index)=>{
   if(!c||typeof c!=='object'||Array.isArray(c)||!c.inputs||typeof c.inputs!=='object'||Array.isArray(c.inputs)||Object.keys(c.inputs).length>12||!Object.values(c.inputs).every(validValue)||!validValue(c.expected))throw Error('Invalid case '+(index+1)+'. Provide inputs and a valid expected result.')
   const actual=evaluateExpression(expression,c.inputs)
   const passed=JSON.stringify(actual)===JSON.stringify(c.expected)
   return {case:index+1,expected:c.expected as Value,actual,passed}
 })
}
