import {stages,stageLabel,type Step,type Scenario} from './spec';
import type {Simulation} from './engine';

export function gradeShift(s:Scenario,a:Simulation,ref:Simulation,people:number,redundant:string[],potential:Record<Step,number>,total:number){
 const ratio=(n:number,d:number)=>d?Math.min(1,n/d):0;
 const busy=Object.entries(a.resourceBusy).reduce((n,[id,t])=>id==='BUBBLE-1'?n:n+t,0);
 const available=(id:string)=>id==='BUBBLE-1'?s.duration:Math.min(s.duration,(s.workHours?.[id]??10)*3600);
 const utilization=ratio(busy,Object.keys(a.resourceBusy).reduce((n,id)=>id==='BUBBLE-1'?n:n+available(id),0));
 // Only a terminal queue owns each unfinished unit. Never charge hypothetical downstream misses.
 const queues=stages.filter(k=>potential[k]>0||s.targets[k]!==undefined||a.ledger[k].closing>0).map(stage=>{
  const l=a.ledger[stage],goal=s.targets[stage],floor=ref.ledger[stage].closing;
  const gap=goal===undefined?0:Math.max(0,l.closing-goal);
  const status=goal===undefined?'NOT_ASSESSED':!gap?'MET':floor>goal?'OBJECTIVE_CAPACITY_SHORTAGE':'ACTIONABLE_GAP';
  const message=status==='NOT_ASSESSED'?'未设置目标 / 不参与考核':status==='MET'?'达标':
   status==='OBJECTIVE_CAPACITY_SHORTAGE'?'客观产能不足 · 满编余 '+floor+'，超目标 '+(floor-goal!):
   '可改善 · 超目标 '+gap+'，'+(stage==='OUT'?'检查共用末检人手':'试排该岗增援，核对供料');
  const load=l.opening+l.forecast+l.external+l.upstream;
  const operators=Object.keys(a.resourceBusy).filter(id=>id.startsWith(stage+'-'));
  return {status,message,stage,goal,load,floor,gap,end:l.closing,processed:l.processed,reference:ref.ledger[stage].processed,
   utilization:ratio(operators.reduce((v,k)=>v+a.resourceBusy[k],0),operators.reduce((v,k)=>v+available(k),0))};
 }).sort((x,y)=>y.gap-x.gap||y.end-x.end);
 const goals=queues.filter(q=>q.status!=='NOT_ASSESSED'),met=goals.filter(q=>q.status==='MET').length;
 const missed=goals.filter(q=>q.gap);
 const verdict=!goals.length?'无已配置考核目标':!missed.length?'本班目标达成':
   [...new Set(missed.map(q=>q.status==='ACTIONABLE_GAP'?'有可改善岗位':'客观产能不足'))].join(' · ');
 const grade=total>=95?'S':total>=85?'A':total>=70?'B':total>=55?'C':'D';
 const hourly=Array.from({length:11},(_,hour)=>({hour,wip:0,out:0,work:0}));
 for(const lot of s.lots)hourly[Math.ceil(lot.at*10/s.duration)].wip+=lot.count;
 for(const event of a.timeline){
  const h=hourly[Math.min(10,Math.ceil(event.time*10/s.duration))];
  h.work+=event.count;h.wip-=event.failed;
  if(event.stage==='OUT'){h.wip-=event.count;h.out+=event.count}
 }
 for(let i=1;i<hourly.length;i++)hourly[i].wip+=hourly[i-1].wip;
 const peak=hourly.reduce((x,y)=>x.wip>=y.wip?x:y);
 const notes=missed.map(q=>stageLabel(q.stage,s)+' · '+q.message);
 if(redundant.length)notes.push('可复算精简配置 '+redundant.join('、'));
 return {review:{version:'v1-baseline-fd003',grade,queues,utilization,met,goals:goals.length,verdict,hourly,peak},notes};
}
export type Review=ReturnType<typeof gradeShift>['review'];
