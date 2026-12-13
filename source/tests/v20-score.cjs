const fs=require('fs'),path=require('path'),assert=require('assert'),ts=require('typescript');
const cache={};function load(name){if(cache[name])return cache[name];const file=path.join(__dirname,'../src',name+'.ts'),out={};cache[name]=out;new Function('exports','require',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(out,id=>load(path.posix.normalize(path.posix.join(path.posix.dirname(name),id))));return out;}
const S=load('v10/spec'),E=load('v10/engine'),P=load('v10/presentation'),old={};
const {carryLots}=load('v10/handoff'),{shiftScenario}=load('v10/plan');
const source=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):require('node:child_process').execFileSync('git',['show','b5d935519a569cc2ab5eff9bc88188f0c53e5e4b:source/src/v10/engine.ts'],{encoding:'utf8'});
new Function('exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(old,()=>S);
let comparisons=0;
for(const mode of ['TV','MNT'])for(const shift of ['DAY','NIGHT']){
 const scenario=shiftScenario(mode,shift,'20261213');
 for(const n of [0,1,2,4]){
  const f=Object.fromEntries(S.visibleTowers(scenario).filter(k=>k!=='BUBBLE').map(k=>[k,Array.from({length:Math.min(n,S.stageSlots(k,scenario))},(_,i)=>i+1)]));
  for(const s of [scenario,{...scenario,disabled:['BD-1'],targets:{},confirmedTargetsOnly:true,weights:{target:50,staff:20,out:30}}]){
   const a=old.evaluate(s,f),b=E.evaluate(s,f);
   assert.deepStrictEqual(a.scoreBreakdown,b.scoreBreakdown);assert.deepStrictEqual(a.simulation.ledger,b.simulation.ledger);
   assert.deepStrictEqual(a.redundant,b.redundant);assert.equal(a.simulation.successfulOut,b.simulation.successfulOut);comparisons++;
  }
 }
 const seed={...scenario,lots:[{...scenario.lots[0],id:'panel',count:1,stage:'BD',at:0,source:'opening'}]};
 const service=S.serviceTime;
 try{
  S.serviceTime=(stage,l)=>stage==='BD'?21600:service(stage,l);
  for(const hours of [4,8,10]){
   const s={...seed,workHours:{'BD-1':hours}};
   const a=E.evaluate(s,{BD:[1]});
   assert.equal(a.simulation.ledger.BD.busySeconds,Math.min(6,hours)*3600);
   assert.equal(a.simulation.ledger.BD.processed,hours>=6?1:0);
   const lots=carryLots(a);assert.equal(lots.length,1);assert.equal(lots[0].origin.id,'panel');
   if(hours===4){
    assert.equal(lots[0].remainingSeconds,7200);
    const next={...seed,lots,shift:shift==='DAY'?'NIGHT':'DAY'};
    for(const f of [{},{UV:[1]}]){
     const wait=E.evaluate(next,f);assert.equal(carryLots(wait)[0].remainingSeconds,7200);assert.equal(wait.simulation.ledger.BD.busySeconds,0)
    }
    const result=E.evaluate(next,{BD:[2]});assert.equal(result.simulation.ledger.BD.busySeconds,7200);
    assert.equal(result.simulation.ledger.BD.processed,1);assert.equal(carryLots(result)[0].stage,'UV');
    const same=E.simulate({...s,disabled:['BD-2']},{BD:[1,2]});assert.equal(same.ledger.BD.processed,0);
   }
   assert(a.simulation.conservation&&a.simulation.identityConservation);
  }
  const late={...seed,workHours:{'BD-1':4},lots:[seed.lots[0],{...seed.lots[0],id:'second',count:1}]};
  const two=E.simulate(late,{BD:[1,2]});assert.equal(two.resourceBusy['BD-2'],28800);assert.equal(two.ledger.BD.processed,2);
 }finally{S.serviceTime=service}
 const lane=mode==='TV'?'VI':'OC_VI';
 const l={...seed.lots[0],stage:lane,kind:'UNKNOWN',mntPanel:'OC'};
 const a=E.evaluate({...seed,lots:[l],duration:130},{[lane]:[1]});
 assert.equal(a.simulation.ledger.OUT.processed,0);
 const b=E.simulate({...seed,lots:carryLots(a)},{[lane]:[1]});
 assert.equal(b.successfulOut,1);assert.equal(b.ledger[lane].processed,0);
 assert.equal(a.simulation.resourceBusy[lane+'-1']+b.resourceBusy[lane+'-1'],service(lane,l)+120);
 const bubble=E.evaluate({...seed,lots:[{...l,stage:'BUBBLE',kind:'POL',count:9}],duration:400},{});
 const finish=E.simulate({...seed,lots:carryLots(bubble)},{});
 assert.deepStrictEqual(finish.batches.map(b=>[b.count,b.end-b.start]),[[8,200],[1,600]]);
}
console.log('PASS',comparisons,'baseline score/ledger comparisons; 4 BU shifts; 4/8/10 h, same-shift and next-shift, disabled, unattended, shared OUT and batch carry');
const {canHandoff,applyHandoff}=load('v10/handoff');
for(const bu of ['TV','MNT']){
 const day=shiftScenario(bu,'DAY','20261213'),night=shiftScenario(bu,'NIGHT','20261213');
 const prev=E.evaluate({...day,lots:[{...day.lots[0],source:'external',at:35990,count:1}]},{BD:[1]});
 const copy=S.clone(night),later=copy.lots.filter(l=>l.source!=='opening');
 assert(canHandoff(prev,copy));assert(applyHandoff(prev,copy));
 const opening=copy.lots.filter(l=>l.source==='opening');
 assert.equal(opening.length,1);assert.equal(opening[0].count,prev.simulation.closing);
 assert.equal(opening[0].remainingSeconds,S.serviceTime('BD',day.lots[0])+35990-36000);
 assert.deepStrictEqual(copy.lots.filter(l=>l.source!=='opening'),later);
 const invalid=[[undefined,night],[prev,day],[E.evaluate(night,{}),day],[prev,shiftScenario(bu,'NIGHT','20261214')],[E.evaluate(night,{}),shiftScenario(bu,'DAY','20261214')],[prev,{...night,mode:bu==='TV'?'MNT':'TV'}],[prev,{...night,synthetic:false}],[prev,{...night,id:'other'}]];
 for(const date of [undefined,'','20260230','2026-12-13'])invalid.push([{...prev,scenarioSnapshot:{...day,date}},{...night,date}]);
 for(const [result,next] of invalid){
  const trapped=result&&{...result,get simulation(){throw Error('carryLots accessed rejected result')}};
  const snapshot=JSON.stringify(next);
  assert.equal(canHandoff(trapped,next),false);assert.equal(applyHandoff(trapped,next),false);
  assert.equal(JSON.stringify(next),snapshot);
 }
 console.log(bu,'DAY to NIGHT remaining seconds',opening[0].remainingSeconds,'rejected unchanged',invalid.length)
}
