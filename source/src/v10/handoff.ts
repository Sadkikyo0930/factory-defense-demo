import type {BattleResult} from './engine';
import {route,type Lot} from './spec';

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
