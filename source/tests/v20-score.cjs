const fs=require('fs'),path=require('path'),assert=require('assert'),ts=require('typescript');
const cache={};function load(name){if(cache[name])return cache[name];const file=path.join(__dirname,'../src',name+'.ts'),out={};cache[name]=out;new Function('exports','require',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(out,id=>load(path.posix.normalize(path.posix.join(path.posix.dirname(name),id))));return out;}
const S=load('v10/spec'),E=load('v10/engine'),P=load('v10/presentation'),old={};
new Function('exports','require',ts.transpileModule(fs.readFileSync(path.join(__dirname,'fixtures/v10/engine-before-visual.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(old,()=>S);
const full=Object.fromEntries(S.towers.filter(s=>s!=='BUBBLE').map(s=>[s,Array.from({length:S.slots[s]},(_,i)=>i+1)]));let checks=0;
const s=S.demoScenario(),stopped=E.evaluate(s,{}),all=E.evaluate(s,full);
assert.equal(stopped.scoreBreakdown.total,0);
assert.equal(all.review.grade==='S'||all.review.grade==='A',true);
assert.equal(E.evaluate({...s,lots:[]},{}).review.grade,'N/A');
const demand={...s,lots:[{...s.lots[5],count:4000}],targets:{VI:20}};
const cap=E.evaluate(demand,{VI:[1,2,3,4]}),part=E.evaluate(demand,{VI:[1]});
assert(cap.simulation.closing>20);assert.equal(cap.scoreBreakdown.total,100);
assert(part.scoreBreakdown.total<cap.scoreBreakdown.total);
assert.equal(cap.review.queues[0].gap,0);assert.equal(cap.review.hourly[10].wip,cap.simulation.closing);
const incomplete=E.evaluate({...s,lots:[{...s.lots[0],at:35999,source:'external'}]},full);
assert.equal(incomplete.scoreBreakdown.out,0);
console.log('PASS objective constraints, no-work, shutdown, benchmark, partial staffing, hourly conservation');
if(process.argv[2]){
 const ref={};
 new Function('exports','require',ts.transpileModule(fs.readFileSync(process.argv[2],'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(ref,()=>S);
 const a=[],b=[],f=Object.fromEntries(Object.keys(full).map(k=>[k,[1]]));
 for(const source of [s,{...s,lots:s.lots.map(l=>({...l,count:l.count*10}))}]){
  a.length=b.length=0;
  for(let i=0;i<13;i++)for(const e of i%2?[ref,E]:[E,ref]){
   const now=performance.now(),r=e.evaluate(source,f),ms=performance.now()-now;
   if(i>1)(e===ref?a:b).push(ms);
   assert.deepStrictEqual(r.simulation,E.simulate(source,f));
  }
  console.log('median ms',a.sort((x,y)=>x-y)[5],b.sort((x,y)=>x-y)[5]);
 }
}
