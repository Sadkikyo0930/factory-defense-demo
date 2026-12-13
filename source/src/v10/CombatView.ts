import Phaser from 'phaser';
import {BattleSession} from './session';
import {Step,Kind,visibleTowers,label,element,colors,assets,automaticBubble,stageLabel as displayStage} from './spec';
import {projectBattle,squadState,Squad,hasOperator} from './presentation';
import {CombatEffects} from './CombatEffects';
import {line as army,plant,lamp} from './floor';
const names:Record<Kind,string>={BD:'BD 装甲怪',POL:'POL 薄膜怪',FILM:'覆膜怪',REVIEW:'过判幻影',UNKNOWN:'未分型待检'};
interface Actor {stage:Step;body:Phaser.GameObjects.Container;sprites:Map<string,{sprite:Phaser.GameObjects.Sprite;x:number;scale:number}>;operator?:Phaser.GameObjects.Image;}
interface Enemy {squad:Squad;root:Phaser.GameObjects.Container;body:Phaser.GameObjects.Image;name:Phaser.GameObjects.Text;stageLabel:Phaser.GameObjects.Text;shadow:Phaser.GameObjects.Ellipse;shield:Phaser.GameObjects.Ellipse;x:number;y:number;lastHit:number;}
interface Burst {stage:Step;x:number;y:number;at:number;shield:boolean;}
export class CombatView {
 root:Phaser.GameObjects.Container;actors=new Map<Step,Actor>();enemies:Enemy[]=[];fx:CombatEffects;gfx:Phaser.GameObjects.Graphics;
 quality=1;private pool:Enemy[]=[];private free:Burst[]=[];private lamps=new Map<Step,Phaser.GameObjects.Arc>();private cargo:Phaser.GameObjects.Image[]=[];
 private stagePulse=new Map<string,number>();
 private burst(stage:Step,x:number,y:number,at:number,shield:boolean){
  const b=this.free.pop()??{stage,x,y,at,shield};Object.assign(b,{stage,x,y,at,shield});this.bursts.push(b);
 }
 active=false;time=0;private marks=new Set<string>();private bursts:Burst[]=[];
 readonly telemetry={casts:[] as {stage:Step;squadId:string;resource:string;at:number}[],shields:[] as {stage:Step;squadId:string;at:number}[],outcomes:[] as {squadId:string;outcome:string;at:number}[],maxActiveEffects:0};
 constructor(readonly scene:Phaser.Scene,readonly session:BattleSession){this.root=scene.add.container().setVisible(false).setDepth(5);this.gfx=scene.add.graphics();this.fx=new CombatEffects(this.gfx);this.root.add(this.gfx);}
 private text(x:number,y:number,value:string,size=18,color='#e2efff'){return this.scene.add.text(x,y,value,{fontFamily:'Microsoft YaHei',fontSize:size,color,fontStyle:'bold',align:'center',stroke:'#0c1c37',strokeThickness:3}).setOrigin(.5);}
 hide(){this.active=false;this.root.setVisible(false);}
 resize(){const scale=Math.min(this.scene.scale.width/1600,this.scene.scale.height/900);this.root.setScale(scale).setPosition((this.scene.scale.width-1600*scale)/2,(this.scene.scale.height-900*scale)/2);}
 start(){for(const e of this.enemies){this.root.remove(e.root);this.pool.push(e)}
  this.root.remove(this.gfx);this.root.removeAll(true);this.lamps.clear();this.cargo=[];this.actors.clear();this.enemies=[];this.marks.clear();this.bursts=[];this.telemetry.casts=[];this.telemetry.shields=[];this.telemetry.outcomes=[];this.telemetry.maxActiveEffects=0;
  const s=this.scene;
  this.root.add(plant(s,this.session.scenario,true,army));
  for(let i=0;i<4;i++){const parcel=s.add.image(0,0,'parcel').setDisplaySize(51,32);this.root.add(parcel);this.cargo.push(parcel)}
  const formation=this.session.formation;
  for (const stage of visibleTowers(this.session.scenario)) {
   const [x,y]=army[stage], color=colors[stage];
   const group=s.add.container(x,y);
   const led=lamp(s,stage,0,-43);this.lamps.set(stage,led);group.add(led);
   const sprites=new Map<string,{sprite:Phaser.GameObjects.Sprite;x:number;scale:number}>();
   const deployed=formation[stage]||[];
   let operator:Phaser.GameObjects.Image|undefined;
   if(stage==='BUBBLE'){
    group.add(s.add.ellipse(0,65,90,20,0x312566,.75).setStrokeStyle(2,color,.8));
    if(automaticBubble(this.session.scenario)||this.session.bubbleOperatorDeployed){
     operator=s.add.image(35,64,'v10-bubble-operator').setOrigin(.5,1);
     operator.setScale(Math.min(119/operator.width,153/operator.height));
     if(this.session.scenario.disabled.includes('BUBBLE-1'))operator.setAlpha(.45);
     group.add(operator);
    }
   }
   for(const [index,slot] of deployed.entries()){
    const offset=28+(index-(deployed.length-1)/2)* (deployed.length===4?40:46);
    const scale=(deployed.length===1?129:deployed.length===2?110:94)/220;
    const sprite=s.add.sprite(offset,64-110*scale,'v10-'+assets[stage]+'-idle').setScale(scale);
    sprite.play('v10-'+assets[stage]+'-idle');
    group.add(s.add.ellipse(offset,65,deployed.length===1?90:43,20,0x061628,.8).setStrokeStyle(2,color,.75));
    group.add(sprite);
    sprites.set(stage+'-'+slot,{sprite,x:offset,scale});
   }
   if(stage!=='BUBBLE'&&!deployed.length)group.add(s.add.ellipse(0,62,65,18,color,.09).setStrokeStyle(2,color,.24));
   group.add(this.text(0,-76,displayStage(stage,this.session.scenario)+' · '+element[stage],18,deployed.length||stage==='BUBBLE'?'#dcecff':'#dcecff'));
   this.root.add(group);
   this.actors.set(stage,{stage,body:group,sprites,operator});
  }
  for(const squad of projectBattle(this.session.scenario,this.session.result!.simulation)){if(squad.beats.some(beat=>!hasOperator(beat,this.session.scenario,formation)))throw Error('动画记录与岗位可用性不一致');const frame=squad.kind==='UNKNOWN'?'REVIEW':squad.kind;
   let e=this.pool.pop();
   if(!e){
    const root=s.add.container(),body=s.add.image(0,0,'v10-monsters',frame),shadow=s.add.ellipse(0,51,101,21,0x142443,.55),shield=s.add.ellipse(0,0,126,124,0xc1faff,.1),name=this.text(0,-79,'',17),stageLabel=this.text(0,61,'',17);
    root.add([shadow,shield,body,name,stageLabel]);e={squad,root,body,shadow,shield,name,stageLabel,x:0,y:0,lastHit:-Infinity};
   }
   e.squad=squad;e.x=1680;e.y=207+squad.lane*188;e.lastHit=-Infinity;e.body.setFrame(frame);e.body.setScale(128/e.body.width);e.name.setText(names[squad.kind]);e.shield.setStrokeStyle(2,0xc4efff,.55);e.stageLabel.setText('');
   this.root.add(e.root);this.enemies.push(e);
  }
  this.root.add(this.gfx);this.root.setVisible(true);this.active=true;this.resize();this.render(0);
 }
 render(time:number){if(!this.active)return;this.time=time;this.fx.clear();const stagePulse=this.stagePulse;stagePulse.clear();
  this.cargo.forEach((o,i)=>{const dx=(time*176+i*215)%930;o.setPosition(649+dx,235+i*188-dx*.035).setVisible(this.quality>0&&this.enemies.some(e=>e.squad.lane===i&&e.squad.beats.length>0&&time>=e.squad.spawn&&time<e.squad.finish))});let activeEffects=0;
  for(const enemy of this.enemies){const q=enemy.squad,state=squadState(q,time),age=time-q.spawn;
   enemy.root.setVisible(state.state!=='hidden');if(state.state==='hidden')continue;
   const x=enemy.x-age*245;
   enemy.root.setPosition(Math.max(668,x),enemy.y);if(x>1670){enemy.root.setVisible(false);continue;}
   enemy.root.setAlpha(1).setScale(1);
   enemy.body.clearTint();
   enemy.body.x=0;
   enemy.body.y=Math.sin(age*22)*4;
   if(this.quality>0){
    const color={BD:0xffc24b,POL:0xb5e5ff,FILM:0x60ffd4,REVIEW:0xe390ff,UNKNOWN:0xb69aff}[q.kind];
    const px=enemy.root.x,py=enemy.y;
    this.gfx.lineStyle(3,color,.8);
    if(q.kind==='BD')this.gfx.strokeTriangle(px-63,py,px-48,py-21,px-48,py+21);
    else if(q.kind==='POL')this.gfx.strokeEllipse(px,py,147,24+12*Math.sin(time*9));
    else if(q.kind==='FILM')this.gfx.lineBetween(px-49,py+Math.sin(age*6)*35,px+48,py+Math.sin(age*6)*35);
    else for(let i=0;i<3;i++)this.gfx.fillStyle(color,.7).fillCircle(px+59+i*8,py+Math.sin(age*7+i)*21,4-i);
   }
   enemy.body.angle=Math.sin(age*17)*4;
   enemy.shadow.setScale(1+.03*Math.sin(age*8),1);enemy.shield.setAlpha(state.state==='advance'?.6:.25);const caption=displayStage(state.stage,this.session.scenario);if(enemy.stageLabel.text!==caption&&time<q.finish)enemy.stageLabel.setText(caption).setColor('#'+colors[state.stage].toString(16).padStart(6,'0'));
   const beat=q.beats[state.beat];if(beat&&time>=beat.start&&time<=beat.end){const realStage=beat.stage,actor=this.actors.get(realStage==='OUT'?beat.resource.replace(/-\d+$/,'') as Step:realStage);if(actor){const stage=realStage==='OUT'?beat.resource.replace(/-\d+$/,'') as Step:realStage,p=(time-beat.start)/(beat.end-beat.start),key=q.id+':cast:'+state.beat;
     if(!this.marks.has(key)){this.marks.add(key);this.telemetry.casts.push({stage:realStage,squadId:q.id,resource:beat.resource,at:time});}stagePulse.set(beat.resource,Math.max(stagePulse.get(beat.resource)||0,Math.sin(Math.min(1,p/.5)*Math.PI)));
     this.fx.projectile(stage,{x:actor.body.x+(actor.sprites.get(beat.resource)?.x||0)+29,y:actor.body.y+4},{x:enemy.root.x,y:enemy.root.y-12},p,time);activeEffects++;
     if(p>.42&&p<.78){enemy.body.setTint(0xffe4c1);enemy.body.x=Math.sin(time*88)*7;enemy.body.angle=Math.sin(time*63)*6;this.fx.crack(enemy.root.x,enemy.y,colors[stage],.65);}else enemy.body.x=0;
     const hitKey=q.id+':hit:'+state.beat;if(p>=.46&&!this.marks.has(hitKey)){this.marks.add(hitKey);enemy.lastHit=time;this.burst(stage,enemy.root.x,enemy.y-10,time,false);}if(time-enemy.lastHit<.055)enemy.body.setTintFill(0xfff6dd);
    }}
   for(let i=0;i<q.beats.length;i++){const b=q.beats[i],key=q.id+':shield:'+i;if(b.fraction===1&&time>=b.end&&!this.marks.has(key)){this.marks.add(key);this.telemetry.shields.push({stage:b.stage,squadId:q.id,at:time});this.burst(b.stage==='OUT'?'VI':b.stage,enemy.root.x,enemy.y-12,time,true);}}
   if(state.state==='defeated'||state.state==='escape'||state.state==='waiting'&&time>=q.finish){const key=q.id+':outcome';if(!this.marks.has(key)){this.marks.add(key);this.telemetry.outcomes.push({squadId:q.id,outcome:q.outcome,at:time});}
    const p=Phaser.Math.Clamp((time-q.finish)/.44,0,1);if(q.outcome==='success'){enemy.stageLabel.setText('维修完成');enemy.root.setAlpha(1-p).setScale(1-p*.65);enemy.body.angle=p*28;enemy.body.y-=p*35;if(p<.4)this.fx.burst('BD',enemy.root.x,enemy.y,.38*p,true);}
    else if(q.outcome==='failure'){enemy.stageLabel.setText('抵抗 · 待返修').setColor('#ffb49d');enemy.shield.setAlpha(.8).setStrokeStyle(5,0xff9caa,.8);enemy.root.x+=p*560;enemy.root.setAlpha(1-p*.85);enemy.body.angle=-p*14;}
    else{enemy.stageLabel.setText(displayStage(q.finalStage,this.session.scenario)+' · 仍在推进');enemy.root.x-=p*55;enemy.body.setTint(0x9cafc4);enemy.shield.setAlpha(.2);}
   }
  }
  for(const actor of this.actors.values()){
   for (const [resource,unit] of actor.sprites) {
    const pulse=stagePulse.get(resource)||0;
    unit.sprite.x=unit.x+pulse*9;
    unit.sprite.angle=-pulse*8;
    const key='v10-'+assets[actor.stage]+'-'+(pulse>0?'work':'idle');
    if(unit.sprite.anims.currentAnim?.key!==key)unit.sprite.play(key);
   }
   const lightning=stagePulse.get('BUBBLE-1')||0;
   if(actor.operator){
    actor.operator.x=35+lightning*9;
    actor.operator.setAngle(-lightning*7);
    if(lightning>.1){
     actor.operator.setTint(0xe8d0ff);
     this.gfx.fillStyle(colors.BUBBLE,lightning*.25).fillCircle(actor.body.x+29,actor.body.y+4,24);
    }else actor.operator.clearTint();
   }
  }
  for(const [k,o] of this.lamps){const on=this.actors.get(k)!;const pulse=k==='BUBBLE'?stagePulse.get('BUBBLE-1'):[...on.sprites.keys()].some(id=>stagePulse.has(id));o.setFillStyle(pulse?0xffed70:0x2eb49d).setScale(pulse?1.65:1)}
  for(let i=this.bursts.length-1;i>=0;i--){const b=this.bursts[i],age=time-b.at;if(age>(b.shield?.48:.28)){this.free.push(b);this.bursts.splice(i,1);continue}
   if(this.quality||b.shield)this.fx.burst(b.stage,b.x,b.y,age,b.shield);
   if(this.quality===2)this.gfx.lineStyle(3,colors[b.stage],Math.max(0,1-age*3)).strokeCircle(b.x,b.y,26+age*186);
  }this.telemetry.maxActiveEffects=Math.max(this.telemetry.maxActiveEffects,activeEffects+this.bursts.length);
 }
 get debug(){return {time:this.time,casts:this.telemetry.casts.length,shields:this.telemetry.shields.length,activeShields:this.bursts.filter(b=>b.shield).length,freshShield:this.bursts.some(b=>b.shield&&this.time-b.at<.12),outcomes:this.telemetry.outcomes.length,texts:this.enemies.filter(e=>e.root.visible&&e.root.alpha>.05).flatMap(e=>[e.name.text,e.stageLabel.text]),enemies:this.enemies.map(e=>({id:e.squad.id,lotId:e.squad.lotId,ordinal:e.squad.ordinal,initialStage:e.squad.initialStage,kind:e.squad.kind,x:e.root.x,y:e.root.y,visible:e.root.visible,alpha:e.root.alpha,hp:squadState(e.squad,this.time).hp,spawn:e.squad.spawn,lane:e.squad.lane,wave:e.squad.column,stage:e.stageLabel.text,outcome:e.squad.outcome,state:squadState(e.squad,this.time).state})),maxActiveEffects:this.telemetry.maxActiveEffects};}
}
