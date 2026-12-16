import {chromium} from 'playwright';
import {scoreServer} from '../services/scores/server.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const baseline=process.argv[2]==='before',dist=baseline?'before':'dist';
const server=scoreServer({file:':memory:',dist});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||chromium.executablePath()});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}});
 p.setDefaultTimeout(6000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const folder='tests/evidence/fd004';
 await mkdir(folder,{recursive:true});
 const shot=async name=>{
  await p.waitForTimeout(230);
  await p.screenshot({path:folder+'/'+(baseline?'before':'after')+'-'+name+'.jpg',quality:86});
 };
 const plus=k=>p.click('[data-plus="'+k+'"]');
 const field=id=>p.locator('select[data-slot="'+id+'"]');
 const hours=async(id,n)=>field(id).selectOption(String(n));
 const check=async(id,n)=>{
  assert.equal(await field(id).inputValue(),String(n));
  assert.equal(await p.evaluate(id=>v10Session.scenario.workHours?.[id]??10,id),n);
 };
 const layout=async()=>{
  const bad=await p.evaluate(()=>[...document.querySelectorAll('.element-row')].filter(row=>{
   const rect=row.getBoundingClientRect(),left=document.querySelector('#game').getBoundingClientRect().left;
   const name=row.querySelector('.element-select span:last-child'),minus=row.querySelector('[data-minus]');
   if(name&&name.getBoundingClientRect().right>minus.getBoundingClientRect().left)return true;
   return row.scrollWidth>row.clientWidth+1||rect.right>left||[...row.querySelectorAll('select')].some(el=>{
    const box=el.getBoundingClientRect();
    return box.right>rect.right||box.top<row.querySelector('[data-plus]').getBoundingClientRect().bottom;
   })
  }).map(row=>row.dataset.stage));
  assert.deepEqual(bad,[]);
 };
 await p.goto('http://127.0.0.1:'+server.address().port+'/?qa&renderer=canvas');
 await p.waitForFunction(()=>window.v10Scene?.ready);
 for(const k of ['REMOVE','REMOVE','REMOVE','TAPE','BD','BD','UV'])await plus(k);
 if(!baseline){
  await check('REMOVE-1',10);
  await hours('REMOVE-2',8);await hours('REMOVE-3',4);await hours('BD-1',8);
  await hours('REMOVE-2',0);assert.equal(await field('REMOVE-2').count(),0);
  await check('REMOVE-3',4);await plus('REMOVE');await check('REMOVE-2',10);await hours('REMOVE-2',8);
  await p.click('[data-minus=REMOVE]');await plus('REMOVE');await check('REMOVE-2',10);await hours('REMOVE-2',8);
  await layout();
 }
 await p.locator('.roster').evaluate(el=>el.scrollTop=0);await shot('tv');
 await p.click('#task-settings');
 if(baseline){
  await p.click('#hours-toggle');await hours('REMOVE-2',8);await hours('REMOVE-3',4);await hours('BD-1',8);
 }else{
  assert.equal(await p.locator('#hours-panel,#work-hours,#hours-toggle,#task-dialog [data-slot]').count(),0);
  await shot('task');
 }
 await p.click('#apply-task');
 if(!baseline)await check('REMOVE-3',4);
 await p.click('#battle-start');await p.fill('#challenge-player','Synthetic');await p.press('#challenge-player','Enter');
 await p.waitForFunction(()=>v10Session.phase==='battle');
 if(!baseline){
  assert(await field('REMOVE-2').isDisabled());
  await field('REMOVE-2').evaluate(el=>{el.value='4';el.dispatchEvent(new Event('change'))});
  assert.equal(await p.evaluate(()=>v10Session.scenario.workHours['REMOVE-2']),8);
 }
 await p.click('#skip-battle');await p.waitForSelector('#battle-result[open]');
 assert.equal(await p.evaluate(()=>v10Session.result.scoreBreakdown.total),57.7);
 console.log('TV',await p.evaluate(()=>JSON.stringify(v10Session.result.scoreBreakdown)));
 await shot('result');
 await p.click('#detailed-recap summary');await p.locator('#battle-result').evaluate(el=>el.scrollTop=el.scrollHeight);
 await shot('detail');
 if(!baseline){
  const text=await p.innerText('#result-content');
  assert.doesNotMatch(text,/冗余|反事实|满编参考|精简配置|可裁减|撤除/);
  for(const word of ['人员安排得分','WIP 目标得分','出货得分','实际出货','未达标目标数'])assert(text.includes(word));
  assert.equal(await p.locator('.result-highlights>div').count(),2);
  assert.equal(await p.locator('.trend>div').count(),3);
  await p.click('#result-retry');await check('REMOVE-2',8);await check('REMOVE-3',4);
  await p.click('#clear-formation');await plus('REMOVE');await check('REMOVE-1',10);
  await p.selectOption('#bu-mode','MNT');
  for(let i=0;i<4;i++)await plus('OC_VI');
  await hours('OC_VI-2',8);await hours('OC_VI-3',4);await check('OC_VI-4',10);
  await plus('LCM_VI');await hours('LCM_VI-1',4);
  assert.equal(await p.locator('[data-hours=BUBBLE] select').count(),0);
  await layout();await p.locator('.roster').evaluate(el=>el.scrollTop=el.scrollHeight);await shot('mnt');
  await p.setViewportSize({width:1600,height:900});await layout();
  await p.click('#clear-formation');await plus('LCM_VI');await check('LCM_VI-1',10);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',dist,b.version());
}finally{await b.close();server.close()}
