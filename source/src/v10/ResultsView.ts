import {BattleResult,outByInspection} from './engine';
import {Scenario,stageLabel,visibleTowers,type InspectionStage} from './spec';
export function renderResults(body:HTMLElement,r:BattleResult,s:Scenario){body.replaceChildren();const score=r.scoreBreakdown,sim=r.simulation,out=outByInspection(s,sim),outTargetLane=s.mode==='MNT'?'OC_VI':'VI';
 const rows=visibleTowers(s),missed=rows.filter(stage=>(!s.confirmedTargetsOnly||s.targets[stage]!==undefined)&&sim.ledger[stage].closing>(s.targets[stage]||0)||stage===outTargetLane&&(!s.confirmedTargetsOnly||s.targets.OUT!==undefined)&&sim.ledger.OUT.closing>(s.targets.OUT||0));
 const v=r.review;
 const stars=score.total>=90?3:score.total>=70?2:score.total>=50?1:0;
 const hero=document.createElement('section');hero.className='result-hero';hero.innerHTML=`<div class="result-stars" aria-label="${stars} 星">${v.grade}　${'★'.repeat(stars)+'☆'.repeat(3-stars)}</div><div class="result-verdict">${missed.length?'防线仍有堵点':'本班目标达成'}</div><div class="result-big-score">${score.total.toFixed(1)}<small>/ 100</small></div><p>V2 · 同条件满编参考　${v.met}/${v.goals} 目标达标　利用率 ${Math.round(v.utilization*100)}%</p>`;body.append(hero);
 const parts=document.createElement('section');parts.className='result-parts';for(const [name,value,max] of [['WIP 达标',score.target,score.weights.target],['人员与产能合理性',score.staff,score.weights.staff],['有效 OUT',score.out,score.weights.out]] as const){const item=document.createElement('div');item.innerHTML=`<span>${name}</span><strong>${max?value.toFixed(1):"不适用"} <small>/ ${max}</small></strong>`;parts.append(item);}body.append(parts);
 const highlights=document.createElement('section');highlights.className='result-highlights';for(const [name,value] of [['成功 OUT',sim.successfulOut],['目标未达标岗位',missed.length],['反事实冗余人员',r.redundant.length]]){const item=document.createElement('div');item.innerHTML=`<strong>${value}</strong><span>${name}</span>`;highlights.append(item);}body.append(highlights);
 const explanation=document.createElement('p');explanation.className='result-overview';explanation.textContent=missed.length?'需改善：'+missed.map(stage=>stageLabel(stage,s)).join('、')+'。上游堵料和下游等待已计入相同生产模型。':'所有岗位期末 WIP 均达到本班目标。'+(r.redundant.length?'部分人员撤除后结果不变，可在同任务中重布阵验证。':'没有识别出可直接撤除的冗余人员。');explanation.textContent=r.notes.slice(0,3).join(' · ')||'无可避免扣分项，保持当前编组';body.append(explanation);
 const trend=document.createElement('section');trend.className='trend';
 for(const k of ['wip','work','out'] as const){
  const values=v.hourly.map(h=>h[k]),max=Math.max(1,...values);
  const chart=document.createElement('div');
  chart.innerHTML='<b>'+({wip:'整点 WIP',work:'每小时处理次数',out:'每小时出货'})[k]+'</b><section>'+values.map((n,h)=>'<i title="'+h+' h · '+n+'" style="height:'+Math.max(2,n/max*100)+'%"></i>').join('')+'</section><small>峰值 '+Math.max(...values)+' · 第 '+values.indexOf(Math.max(...values))+' 小时</small>';
  trend.append(chart)
 }body.append(trend);
 const worst=v.queues[0],hint=document.createElement('p');
 hint.textContent=worst?.end?'首要积压 · '+stageLabel(worst.stage,s)+' 余 '+worst.end+' 片，超可达线 '+worst.gap+' 片':'本班没有期末积压';body.append(hint);
 const details=document.createElement('details');details.id='detailed-recap';const summary=document.createElement('summary');summary.textContent='生产复盘';details.append(summary);
 const metrics=document.createElement('p');metrics.className='result-metrics';metrics.textContent=`期初 ${sim.opening} + 独立 IN ${sim.input} + 预测 NG 任务量 ${sim.forecastInput} = 期末 ${sim.closing} + 成功 OUT ${sim.successfulOut} + 本轮失败返修 ${sim.failurePool}。部署 ${r.deployed} 人；同情景可行 OUT 基准 ${r.benchmarkOut}。`;details.append(metrics);
 for(const q of v.queues){
  const item=document.createElement('div');item.className='queue-line';
  item.textContent=stageLabel(q.stage,s)+'　实际 / 满编参考 '+q.processed+' / '+q.reference+'　超可达线 '+q.gap+'　'+(q.stage==='OUT'?'工时归并末检':'利用率 '+Math.round(q.utilization*100)+'%');
  details.append(item)
 }
 const table=document.createElement('table');table.innerHTML='<thead><tr><th>工序</th><th>期初</th><th>独立 IN</th><th>预测 NG</th><th>实际流入</th><th>完成</th><th>期末 / 目标</th><th>状态</th><th>工时 / COF</th></tr></thead>';const tbody=document.createElement('tbody');
 const openingByStage=new Map<string,number>();
 for(const lot of s.lots)if(lot.source==='opening')openingByStage.set(lot.stage,(openingByStage.get(lot.stage)??0)+lot.count);
 for(const stage of rows){
  const l=sim.ledger[stage],shipping=out[stage as InspectionStage],tr=document.createElement('tr'),met=!missed.includes(stage);
  tr.dataset.stage=stage;if(!met)tr.className='missed';
  const target=l.closing+' / '+(s.targets[stage]??(s.confirmedTargetsOnly?'未设':0));
  const outTarget=stage===outTargetLane?'（OUT 总待 '+sim.ledger.OUT.closing+' / 目标 '+(s.targets.OUT??'未设')+'）':'';
  for(const value of [stageLabel(stage,s),(openingByStage.get(stage)??0)+(shipping?.opening??0),l.external+(shipping?.external??0),l.forecast,l.upstream,
   shipping?l.processed+' 检 / '+shipping.completed+' OUT':l.processed,
   shipping?'待检 '+target+'；待 OUT '+shipping.closing+outTarget:target,
   s.confirmedTargetsOnly&&s.targets[stage]===undefined&&!(stage===outTargetLane&&s.targets.OUT!==undefined)?'不考核':met?'达标':'未达标',
   stage==='TAPE'?l.cof.toFixed(1)+' COF':((l.busySeconds+(shipping?.busySeconds??0))/3600).toFixed(2)+'h']){
   const td=document.createElement('td');td.textContent=String(value);tr.append(td);
  }tbody.append(tr);
 }table.append(tbody);const scroll=document.createElement('div');scroll.className='table-scroll';scroll.append(table);details.append(scroll);
 const notes=document.createElement('p');notes.className='result-notes';notes.textContent='同种子满编参考并非理论最优。按实际完成进度限制目标和兵力分，缺项重新折权。冗余岗位：'+(r.redundant.join('、')||'无')+'。普通闲时不直接等于可裁减人力。'+r.notes.join('；')+'。FA '+s.rawFA+' 只保留来源。'+s.sourceNote;details.append(notes);body.append(details);
}
