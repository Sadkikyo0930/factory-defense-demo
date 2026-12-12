import {stages,stageLabel,type Step,type Scenario} from './spec';
import type {Simulation} from './engine';

export function gradeShift(s:Scenario,a:Simulation,ref:Simulation,people:number,redundant:string[],potential:Record<Step,number>){
 const ratio=(n:number,d:number)=>d?Math.min(1,n/d):0;
 const busy=Object.entries(a.resourceBusy).reduce((n,[id,t])=>id==='BUBBLE-1'?n:n+t,0);
 const utilization=ratio(busy,people*s.duration);
 // Only a terminal queue owns each unfinished unit. Never charge hypothetical downstream misses.
 const queues=stages.filter(k=>potential[k]>0).map(stage=>{
  const l=a.ledger[stage],goal=s.targets[stage],floor=ref.ledger[stage].closing;
  const gap=Math.max(0,l.closing-Math.max(goal??0,floor));
  const load=l.opening+l.forecast+l.external+l.upstream;
  const operators=Object.keys(a.resourceBusy).filter(id=>id.startsWith(stage+'-'));
  return {stage,goal,load,floor,gap,end:l.closing,processed:l.processed,reference:ref.ledger[stage].processed,
   utilization:ratio(operators.reduce((v,k)=>v+a.resourceBusy[k],0),operators.length*s.duration)};
 }).sort((x,y)=>y.gap-x.gap||y.end-x.end);
 const goals=queues.filter(q=>q.goal!==undefined),met=goals.filter(q=>q.end<=q.goal!).length;
 const steps=(sim:Simulation)=>stages.reduce((n,k)=>n+sim.ledger[k].processed,0);
 const flow=ratio(steps(a),steps(ref)),excess=goals.reduce((n,q)=>n+q.gap*(s.importance?.[q.stage]??1),0);
 const applicable=goals.length>0&&steps(ref)>0;
 const ceiling=1-ratio(excess,Math.max(1,ref.total-ref.unreleased));
 const active={target:applicable?s.weights.target:0,staff:people&&steps(ref)?s.weights.staff:0,out:ref.successfulOut?s.weights.out:0};
 const sum=active.target+active.staff+active.out;
 const norm=(value:number)=>sum?value*100/sum:0;
 const weights={target:norm(active.target),staff:norm(active.staff),out:norm(active.out)};
 // Gate credit on completed work against fixed demand. A stopped line cannot earn idle target points.
 const target=weights.target*Math.min(ceiling,flow);
 const effective=ratio(people-redundant.length,people);
 const staff=weights.staff*flow*effective*(1-(1-utilization)*(1-effective)*.25);
 const out=weights.out*ratio(a.successfulOut,ref.successfulOut);
 const total=Math.round((target+staff+out)*10)/10;
 const grade=!sum?'N/A':total>=95?'S':total>=85?'A':total>=70?'B':total>=55?'C':'D';
 const hourly=Array.from({length:11},(_,hour)=>({hour,wip:0,out:0,work:0}));
 for(const lot of s.lots)hourly[Math.ceil(lot.at*10/s.duration)].wip+=lot.count;
 for(const event of a.timeline){
  const h=hourly[Math.min(10,Math.ceil(event.time*10/s.duration))];
  h.work+=event.count;h.wip-=event.failed;
  if(event.stage==='OUT'){h.wip-=event.count;h.out+=event.count}
 }
 for(let i=1;i<hourly.length;i++)hourly[i].wip+=hourly[i-1].wip;
 const peak=hourly.reduce((x,y)=>x.wip>=y.wip?x:y);
 const notes:string[]=[];
 for(const q of queues){
  const name=stageLabel(q.stage,s);
  if(q.gap>0)notes.push(name+' 超可达线 '+q.gap+' 片，'+(q.stage==='OUT'?'核对共用 VI 人手':!q.processed?'检查到岗和设备可用性':'优先试排增援，对比下游吞吐'));
  if(q.goal!==undefined&&q.floor>q.goal)notes.push(name+' 满编仍余 '+q.floor+'，目标 '+q.goal+'，该差额免扣');
 }
 if(redundant.length)notes.push('试减 '+redundant.join('、')+'，同任务复算可保出货及目标边界');
 if(flow<1)notes.push('完成工序次数为满编参考的 '+Math.round(flow*100)+'%，限制目标和兵力得分');
 if(out<weights.out)notes.push('有效出货少于参考 '+(ref.successfulOut-a.successfulOut)+' 片，检查末检与前段供料');
 if(!sum)notes.push('没有适用评分项，本次不排名');
 return {review:{version:'v2-rc1',grade,queues,utilization,met,goals:goals.length,flow,hourly,peak},scoreBreakdown:{target,staff,out,total,weights},notes};
}
export type Review=ReturnType<typeof gradeShift>['review'];
