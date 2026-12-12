import {chromium} from 'playwright';
import {scoreServer} from '../services/scores/server.mjs';
import assert from 'node:assert/strict';
const dist=process.argv[2]||'dist',server=scoreServer({file:':memory:',dist});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||chromium.executablePath()});
try{
const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(8000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});await p.goto('http://127.0.0.1:'+server.address().port+'/?qa&renderer=canvas');
await p.waitForFunction(()=>window.v10Scene?.ready);
await p.evaluate(()=>document.querySelectorAll('[data-plus]').forEach(el=>el.click()));
const shot=name=>p.screenshot({path:'../'+dist+'-'+name+'.jpg',quality:88});
await shot('setup');
const start=async()=>{await p.click('#battle-start');await p.fill('#challenge-player','Test');await p.press('#challenge-player','Enter');await p.waitForFunction(()=>v10Session.phase==='battle')};
await p.evaluate(()=>{
window.framesSeen=[];window.times=[];const s=v10Session,original=s.begin;s.begin=function(){const t=performance.now();const r=original.call(this);times.push(performance.now()-t);return r};
v10Game.events.on('postrender',()=>{if(s.phase==='battle')framesSeen.push(performance.now())})});
await start();await p.waitForTimeout(2600);await shot('combat');await p.waitForSelector('#battle-result[open]');await shot('score');
console.log(await p.evaluate(()=>{let gaps=framesSeen.slice(1).map((t,i)=>t-framesSeen[i]).sort((a,b)=>a-b);return {times,fps:gaps.length*1000/(framesSeen.at(-1)-framesSeen[0]),p95:gaps[Math.floor(gaps.length*.95)],score:v10Session.result.scoreBreakdown,output:v10Session.result.simulation.successfulOut,closing:v10Session.result.simulation.closing,bytes:performance.getEntriesByType('resource').reduce((a,r)=>a+r.encodedBodySize,0)}}));
if(dist==='dist'){
 const snap=()=>p.evaluate(()=>JSON.stringify([v10Session.result.simulation,v10Session.result.scoreBreakdown]));
 const ref=await snap();
 for(const [i,rate] of [2,4,8].entries()){
  await p.click('#result-retry');await p.selectOption('#quality',{index:i});await start();
  await p.click('#pause');const pos=await p.evaluate(()=>v10Scene.progress);await p.waitForTimeout(240);assert.equal(pos,await p.evaluate(()=>v10Scene.progress));
  await p.click('[data-rate="'+rate+'"]');await p.click('#pause');await p.waitForSelector('#battle-result[open]');assert.equal(await snap(),ref)
 }
 await p.click('#result-retry');await start();await p.click('#skip-battle');await p.waitForSelector('#battle-result[open]');assert.equal(await snap(),ref);
 await p.click('#result-retry');const current=()=>p.evaluate(()=>JSON.stringify([v10Session.formation,v10Session.scenario]));
 const before=await current();await p.click('#lab');await p.click('#solve');await p.selectOption('#slots select >> nth=0','0');await p.click('#solve');assert.equal(await p.locator('#comparison article').count(),1);
 await p.selectOption('#slots select >> nth=2','2');await p.click('#solve');assert.equal(await p.locator('#comparison article').count(),2);await shot('plans');await p.click('#done');
 await p.click('#challenge');await p.click('#solve');await p.click('#done');assert.equal(await current(),before);
 await p.selectOption('#work-shift','NIGHT');await p.click('#lab');await p.click('#levels button');await p.click('#solve');assert.equal(await p.locator('#comparison article').count(),1);await p.click('#done');
 await p.selectOption('#bu-mode','MNT');await p.evaluate(()=>document.querySelectorAll('[data-plus]').forEach(el=>el.click()));await p.waitForTimeout(300);await shot('mnt');
 await p.click('#score-history');await p.waitForFunction(()=>document.querySelector('#history-items')?.innerText.includes('v2-rc1'));assert.deepEqual(errors,[]);
 console.log('PASS speeds, quality, pause, skip, five games identical, planner, challenge isolation, handover, MNT, history')
}
}finally{await b.close();server.close()}
