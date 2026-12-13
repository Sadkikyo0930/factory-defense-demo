import type {BattleResult} from './engine';
import {route,type Scenario,type Lot} from './spec';

import {validPlanDate} from './plan';

export function canHandoff(last:BattleResult|undefined,next:Scenario):last is BattleResult {
 const prev=last?.scenarioSnapshot;
 if(!last||!prev||typeof prev.date!=='string'||!validPlanDate(prev.date)||prev.date!==next.date)return false;
 if(!prev.mode||prev.mode!==next.mode||prev.shift!=='DAY'||next.shift!=='NIGHT')return false;
 return last.synthetic===prev.synthetic&&prev.synthetic===next.synthetic&&
  last.scenarioId===prev.id&&prev.id.replace(/(^|:)DAY(?=:|$)/,'$1NIGHT')===next.id;
}

// Recheck on execution, including stale controls retained after a date change.
export function applyHandoff(last:BattleResult|undefined,next:Scenario):boolean {
 if(!canHandoff(last,next))return false;
 const incoming=carryLots(last);
 next.lots=[...incoming,...next.lots.filter(l=>l.source!=='opening')];
 next.id+=':handoff';
 return true;
}

// Keep the original decision identity even when a cohort splits at the shift boundary.
export function carryLots(result:BattleResult):Lot[]{
 const s=result.scenarioSnapshot,old=new Map(s.lots.map(l=>[l.id,l]));
 return result.simulation.visual.terminal.filter(t=>t.outcome==='wip').sort((a,b)=>Number(!!b.remainingSeconds)-Number(!!a.remainingSeconds)).map((t,i)=>{
  const prev=old.get(t.lotId)!;
  const lot:Lot={...prev,id:'carry-'+i,stage:t.stage,source:'opening',count:t.count,at:0,tapeBeforeBD:false,
   remainingSeconds:t.remainingSeconds,origin:{id:prev.origin?.id??prev.id,seed:prev.origin?.seed??s.seed,first:(prev.origin?.first??0)+t.first}};
  const tail=route(prev).slice(t.routeIndex??0);
  if(t.stage==='BLACK')lot.extraBlack=tail[1]==='BLACK';
  if(t.stage==='CUT')lot.extraCut=tail[1]==='CUT';
  if(route(lot).join()!==tail.join())throw Error('交接工序不一致');
  return lot;
 });
}
