import {evaluate,type BattleResult} from './engine';
import {demoScenario,visibleTowers,stageLabel,stageSlots,clone,type Formation,type Scenario,type Step,validate,route} from './spec';
import type {BattleSession} from './session';
import type {Battlefield} from './Battlefield';

export function insights(session:BattleSession,scene:Battlefield,refresh:()=>void){
 const $=(id:string)=>document.getElementById(id)!;
 const tools=document.createElement('div');tools.id='studio';
 tools.innerHTML='<button id="lab">排产沙盘</button><button id="challenge">挑战</button><select aria-label="画质" id="quality"><option>流畅</option><option selected>标准</option><option>精美</option></select><button id="audio">音效 关</button><button id="perf">性能</button>';
 document.querySelector('.mode-controls')!.append(tools);
 const monitor=document.createElement('output');monitor.id='monitor';monitor.hidden=true;document.body.append(monitor);
 $('perf').onclick=()=>monitor.hidden=!monitor.hidden;
 let audio:AudioContext|undefined,sound=false;
 $('audio').onclick=()=>{audio??=new AudioContext();void audio.resume();sound=!sound;$('audio').textContent='音效 '+(sound?'开':'关')};
 function ping(freq:number){
  if(!audio||!sound)return;
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
  o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*1.5,t+.09);
  g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g);g.connect(audio.destination);o.start();o.stop(t+.17);
 }
 const quality=$('quality') as HTMLSelectElement;
 const setQuality=()=>{if(!scene.ready)return;scene.combat.quality=quality.selectedIndex;const fps=[24,30,60][quality.selectedIndex];Object.assign(scene.game.loop,{fpsLimit:fps,_limitRate:1000/fps})};
 quality.onchange=setQuality;
 const hud=$('combat-hud'),actions=document.createElement('div');actions.id='speeds';
 actions.innerHTML='<button id="pause">暂停</button>'+[1,2,4,8].map(n=>'<button data-rate="'+n+'">'+n+'×</button>').join('');hud.append(actions);
 const warning=document.createElement('div');warning.id='alert-line';hud.append(warning);
 const toggle=()=>{
  $('pause').textContent=scene.paused?'继续':'暂停';
  actions.querySelectorAll('button[data-rate]').forEach(b=>b.classList.toggle('on',Number((b as HTMLElement).dataset.rate)===scene.rate));
 };
 $('pause').onclick=()=>{scene.paused=!scene.paused;scene.startedAt=performance.now();scene.anims.paused=scene.paused;toggle()};
 actions.querySelectorAll<HTMLButtonElement>('button[data-rate]').forEach(b=>b.onclick=()=>{scene.rate=Number(b.dataset.rate);scene.startedAt=performance.now();toggle()});
 let frameCount=0,last=0,hit=0,alerts:string[]=[];
 function perf(){
  if(!scene.ready||monitor.hidden)return;frameCount++;const elapsed=performance.now()-last;if(elapsed<500)return;last=performance.now();
  const count=(o:any):number=>o.visible===false?0:Array.isArray(o.list)?o.list.reduce((a:number,k:any)=>a+count(k),0):1;
  monitor.textContent=Math.round(frameCount*1000/elapsed)+' FPS  ·  可见对象 '+count(scene.children)+'  ·  计算 '+scene.simMs.toFixed(1)+' ms';frameCount=0;
 }
 function begin(){
  setQuality();toggle();ping(390);hit=0;
  const r=session.result!,s=session.scenario;
  alerts=r.review.queues.flatMap(q=>{
   const name=stageLabel(q.stage,s),msg=[];
   if(q.end&&q.goal!==undefined&&q.end>q.goal)msg.push(name+' 预计余 '+q.end+'，高于目标 '+q.goal);
   if(q.load&&!q.processed)msg.push(name+' 有 '+q.load+' 片流入，未完成加工，请核对到岗或设备');
   else if(q.gap)msg.push(name+' 瓶颈 · 积压超参考 '+q.gap+'，下游可能断料');
   if(q.stage!=='OUT'&&q.utilization===0&&r.formation[q.stage]?.length)msg.push(name+' 已部署但未作业，核对上游供料');
   if(q.end&&r.simulation.ledger[q.stage].upstream)msg.push(name+' 接收上游 '+r.simulation.ledger[q.stage].upstream+' 片后仍积压 '+q.end);
   return msg;
  });tick()
 }
 function tick(){
  const h=scene.progress*10;
  $('combat-clock').textContent=String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h%1*60)).padStart(2,'0');
  $('combat-caption').textContent=scene.paused?'回放暂停':'班次回放 · '+scene.rate+'×';
  const moment=session.result!.review.hourly[Math.floor(h)];
  const text='整点 WIP '+moment.wip+'　·　'+(alerts.length?'班末预警　'+alerts[Math.floor(h/3)%alerts.length]:'班末预测　暂无积压预警');
  if(text!==warning.textContent)warning.textContent=text;
  const n=scene.combat.telemetry.shields.length;if(n>hit){ping(610);hit=n}
 }
 const modal=document.createElement('dialog');modal.id='planner';document.body.append(modal);
 const plans:BattleResult[]=[];let basis='';
 let handoff:BattleResult|undefined;
 function open(challenge=false,index=0,carry=false){
  if(session.phase!=='setup')return;
  const sd=challenge?demoScenario():clone(session.scenario),army:Formation=challenge?{}:clone(session.formation);
  if(carry&&handoff){
   const from=handoff.scenarioSnapshot;
   const old=new Map(from.lots.map(l=>[l.id,l]));
   const incoming=handoff.simulation.visual.terminal.filter(t=>t.outcome==='wip').map((t,i)=>{
    const prev=old.get(t.lotId)!;
    const lot={...prev,id:'carry-'+i,stage:t.stage,source:'opening' as const,count:t.count,at:0,tapeBeforeBD:false};
    if(t.stage==='BLACK'||t.stage==='CUT'){
     const repeated=handoff!.simulation.visual.services.some(v=>v.lotId===t.lotId&&v.stage===t.stage&&v.end<=from.duration&&v.first<=t.first&&v.first+v.count>t.first);
     if(repeated){if(t.stage==='BLACK')lot.extraBlack=false;else lot.extraCut=false}
    }
    route(lot);return lot
   });
   sd.lots=[...incoming,...sd.lots.filter(l=>l.source!=='opening')];
   sd.id+=':handoff'
  }
  const names=['突发来料','贴膜堆积','设备检修'];
  if(challenge){
   sd.lots.find(l=>l.id==='in-bd')!.count=120;
   if(index===1)sd.lots.find(l=>l.id==='o-film')!.count=150;
   if(index===2)sd.disabled=['BD-2'];
  }
  const key=JSON.stringify(sd);
  if(!challenge&&basis!==key){plans.length=0;basis=key}
  const best=(i:number)=>Number(localStorage.getItem('v2-best-'+i)||0);
  modal.innerHTML='<div class="dialog-heading"><h2>'+(challenge?'独立挑战 · TV':'排产沙盘 · '+(sd.mode||'TV'))+'</h2><button id="done">关闭</button></div><div id="levels"></div><p id="lab-note"></p><section id="slots"></section><button id="solve" class="primary">'+(challenge?'挑战结算':'保存并快速推演')+'</button> <button id="reset-lab">重置方案</button><p id="feedback"></p><div id="comparison"></div>';
  if(!modal.open)modal.showModal();$('done').onclick=()=>modal.close();$('reset-lab').onclick=()=>{if(!challenge)plans.length=0;open(challenge,index,carry)};
  if(!challenge&&handoff&&(handoff.scenarioSnapshot.mode??'TV')===(sd.mode??'TV')&&
   (handoff.scenarioSnapshot.shift??'DAY')!==(sd.shift??'DAY')&&handoff.synthetic===sd.synthetic){
   const use=document.createElement('button');
   use.textContent=carry?'恢复当前任务期初':'交接推演 · 使用上班期末 '+handoff.simulation.closing+' 片';
   use.onclick=()=>open(false,0,!carry);$('levels').append(use)
  }
  if(challenge)names.forEach((n,i)=>{const b=document.createElement('button');b.disabled=i>0&&best(i-1)<70;b.textContent=n+' · '+(b.disabled?'前关 70 分解锁':'最佳 '+best(i));b.classList.toggle('on',i===index);b.onclick=()=>open(true,i);$('levels').append(b)});
  $('lab-note').textContent=challenge?['新增 BD 120 片','贴膜期初 150 片','BD 二号设备停机'][index]+' · 独立合成任务，挑战不写入生产成绩':'仅在本次会话保留，任务变化后清空。首案锁定总人数，调整同等人数后再推演。';
  if(carry)$('lab-note').textContent='仅沙盘：替换为上班期末在制品，保留本班计划。未完工序重新计时，不含返修池。';
  const jobs=visibleTowers(sd).filter(k=>k!=='BUBBLE');
  const count=()=>Object.values(army).reduce((t,a)=>t+(a?.length||0),0);
  const info=()=>{$('feedback').textContent='已排 '+count()+' 人'+(!challenge&&plans.length?' · 需 '+plans[0].deployed+' 人':'')};
  for(const k of jobs){
   const l=document.createElement('label'),v=document.createElement('select');l.textContent=stageLabel(k,sd);
   const slots=Array.from({length:stageSlots(k,sd)},(_,i)=>i+1).filter(i=>!sd.disabled.includes(k+'-'+i));
   for(let i=0;i<=slots.length;i++)v.add(new Option(String(i),String(i)));
   v.value=String(army[k]?.length||0);v.onchange=()=>{army[k]=slots.slice(0,Number(v.value));info()};l.append(v);$('slots').append(l);
  }
  function show(results:BattleResult[]){
   $('comparison').replaceChildren();
   for(const [i,r] of results.entries()){
    const v=r.review,card=document.createElement('article');
    card.innerHTML='<b>'+String.fromCharCode(65+i)+' · '+v.grade+'　'+r.scoreBreakdown.total+' 分</b><p>达标 '+(v.goals?Math.round(v.met/v.goals*100)+'%':'不适用')+'　OUT '+r.simulation.successfulOut+'　期末 '+r.simulation.closing+'　利用率 '+Math.round(v.utilization*100)+'%</p>';
    const detail=document.createElement('div');detail.textContent=visibleTowers(sd).map(k=>stageLabel(k,sd)+' '+(r.formation[k]?.length||0)+'人 / 余'+r.simulation.ledger[k].closing).join('　')+' · 待 OUT '+r.simulation.ledger.OUT.closing;card.append(detail);$('comparison').append(card);
   }
  }
  info();if(!challenge)show(plans);
  $('solve').onclick=()=>{try{
   if(!sd.inConfirmed||sd.conditionalPOLConfirmed===false||sd.productionBlock)throw Error('请先在数据中心确认任务');
   if(!challenge&&plans.length&&plans[0].deployed!==count())throw Error('保持总人数一致再比较');
   if(!challenge&&plans.length>=3)throw Error('已保存三案，可重置后重排');
   validate(sd,army);const r=evaluate(sd,army);
   if(challenge){localStorage.setItem('v2-best-'+index,String(Math.max(best(index),r.scoreBreakdown.total)));open(true,index);show([r]);$('feedback').textContent='本次挑战 · '+count()+' 人'}
   else{plans.push(r);show(plans);info()}
  }catch(e){$('feedback').textContent=(e as Error).message}};
 }
 $('lab').onclick=()=>open();$('challenge').onclick=()=>open(true);
 return {tick,begin,perf,end:()=>{scene.anims.paused=false;handoff=session.result;ping(820)}}
}
