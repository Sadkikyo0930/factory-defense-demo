import {BattleResult,outByInspection} from './engine';
import {Scenario,stageLabel,visibleTowers,type InspectionStage} from './spec';
export function renderResults(body:HTMLElement,r:BattleResult,s:Scenario){body.replaceChildren();const score=r.scoreBreakdown,sim=r.simulation,out=outByInspection(s,sim),outTargetLane=s.mode==='MNT'?'OC_VI':'VI';
 const rows=visibleTowers(s);
 const v=r.review;
 const state=(stage:string)=>v.queues.find(q=>q.stage===stage);
 const describe=(stage:string)=>{
  switch(state(stage)?.status){
   case 'MET':return '达到目标';
   case 'OBJECTIVE_CAPACITY_SHORTAGE':return '未达到目标，现有设备和人员配置下产能不足';
   case 'ACTIONABLE_GAP':return '未达到目标';
   default:return '未设置目标';
  }
 };
 const headline=!v.goals?'未设置目标':v.met===v.goals?'本班目标达成':'未达到目标';
 const stars=score.total>=90?3:score.total>=70?2:score.total>=50?1:0;
 const hero=document.createElement('section');hero.className='result-hero';hero.innerHTML=`<div class="result-stars" aria-label="${stars} 星">${v.grade}　${'★'.repeat(stars)+'☆'.repeat(3-stars)}</div><div class="result-verdict">${headline}</div><div class="result-big-score">${score.total.toFixed(1)}<small>/ 100</small></div>`;body.append(hero);
 const parts=document.createElement('section');parts.className='result-parts';for(const [name,value,max] of [['WIP 目标得分',score.target,score.weights.target],['人员安排得分',score.staff,score.weights.staff],['出货得分',score.out,score.weights.out]] as const){const item=document.createElement('div');item.innerHTML=`<span>${name}</span><strong>${max?value.toFixed(1):"不适用"} <small>/ ${max}</small></strong>`;parts.append(item);}body.append(parts);
 const highlights=document.createElement('section');highlights.className='result-highlights';for(const [name,value] of [['实际出货（片）',sim.successfulOut],['未达标目标数',v.goals-v.met]]){const item=document.createElement('div');item.innerHTML=`<strong>${value}</strong><span>${name}</span>`;highlights.append(item);}body.append(highlights);
 const trend=document.createElement('section');trend.className='trend';
 for(const k of ['wip','work','out'] as const){
  const values=v.hourly.map(h=>h[k]),max=Math.max(1,...values);
  const chart=document.createElement('div');
  chart.innerHTML='<b>'+({wip:'整点 WIP',work:'每小时处理次数',out:'每小时出货'})[k]+'</b><section>'+values.map((n,h)=>'<i title="'+h+' h · '+n+'" style="height:'+Math.max(2,n/max*100)+'%"></i>').join('')+'</section><small>峰值 '+Math.max(...values)+' · 第 '+values.indexOf(Math.max(...values))+' 小时</small>';
  trend.append(chart)
 }body.append(trend);
 const details=document.createElement('details');details.id='detailed-recap';const summary=document.createElement('summary');summary.textContent='生产复盘';details.append(summary);
 const metrics=document.createElement('p');metrics.className='result-metrics';metrics.textContent=`部署 ${r.deployed} 人　期初 ${sim.opening} 片　新增投入 ${sim.input} 片　预测新增 ${sim.forecastInput} 片　期末 ${sim.closing} 片　成功 OUT ${sim.successfulOut} 片　待返修 ${sim.failurePool} 片`;details.append(metrics);
 const table=document.createElement('table');table.innerHTML='<thead><tr><th>工序</th><th>期初</th><th>新增投入</th><th>预测新增</th><th>实际流入</th><th>完成</th><th>期末 / 目标</th><th>状态</th><th>工时 / COF</th></tr></thead>';const tbody=document.createElement('tbody');
 const openingByStage=new Map<string,number>();
 for(const lot of s.lots)if(lot.source==='opening')openingByStage.set(lot.stage,(openingByStage.get(lot.stage)??0)+lot.count);
 for(const stage of rows){
  const l=sim.ledger[stage],shipping=out[stage as InspectionStage],tr=document.createElement('tr'),met=!state(stage)?.gap&&!(stage===outTargetLane&&state("OUT")?.gap);
  tr.dataset.stage=stage;if(!met)tr.className='missed';
  const target=l.closing+' / '+(s.targets[stage]??'未设置');
  const outTarget=stage===outTargetLane?'（OUT 总待 '+sim.ledger.OUT.closing+' / 目标 '+(s.targets.OUT??'未设置')+'）':'';
  for(const value of [stageLabel(stage,s),(openingByStage.get(stage)??0)+(shipping?.opening??0),l.external+(shipping?.external??0),l.forecast,l.upstream,
   shipping?l.processed+' 检 / '+shipping.completed+' OUT':l.processed,
   shipping?'待检 '+target+'；待 OUT '+shipping.closing+outTarget:target,
   describe(stage)+(stage===outTargetLane?'；OUT '+describe('OUT'):''),
   stage==='TAPE'?l.cof.toFixed(1)+' COF':((l.busySeconds+(shipping?.busySeconds??0))/3600).toFixed(2)+'h']){
   const td=document.createElement('td');td.textContent=String(value);tr.append(td);
  }tbody.append(tr);
 }table.append(tbody);const scroll=document.createElement('div');scroll.className='table-scroll';scroll.append(table);details.append(scroll);
 body.append(details);
}
