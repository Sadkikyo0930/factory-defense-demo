import type Phaser from 'phaser';
import {equipment,visibleTowers,type Scenario,type Step} from './spec';

declare const __COMPACT__:boolean;
export const resource=(path:string)=>__COMPACT__?'compact/'+path.replace(/\.png$/,'.webp'):path;
export function plant(scene:Phaser.Scene,s:Scenario,battle:boolean,coords:Record<string,[number,number]>){
 const mnt=s.mode==='MNT',key='plant-'+(mnt?'mnt':'tv')+battle;
 const w=battle?1600:1160,h=battle?900:620;
 if(!scene.textures.exists(key)){
  const texture=scene.textures.createCanvas(key,w,h)!;
  const c=texture.context,sea=mnt?'#8560df':'#088c96',light=mnt?'#dfcaff':'#6effed';
  function image(id:string,x:number,y:number,width:number,height:number){
   const img=scene.textures.get(id).getSourceImage() as HTMLImageElement;
   const scale=Math.min(width/img.width,height/img.height);
   c.drawImage(img,x-img.width*scale/2,y-img.height*scale,img.width*scale,img.height*scale);
  }
  function poly(fill:string,...p:number[]){
   c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=fill;c.fill();
  }
  const rect=(x:number,y:number,a:number,b:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,a,b)};
  const hall=scene.textures.get('v10-hall').getSourceImage() as HTMLImageElement;
  c.drawImage(hall,0,0,w,h*.53);
  const top=battle?130:90;
  const grad=c.createLinearGradient(0,top,0,h);grad.addColorStop(0,mnt?'#a09cc0':'#91b7c9');grad.addColorStop(1,mnt?'#666789':'#466d87');c.fillStyle=grad;c.fillRect(0,top,w,h);
  for(let y=top;y<h;y+=36)for(let x=-(y%72)*2;x<w+72;x+=144)poly('#efffff17',x,y,x+71,y+35,x,y+70,x-71,y+35);
  for(let lane=0;lane<4;lane++){
   const y=battle?207+lane*188:151+lane*128,x=battle?648:699;
   c.save();c.translate(x,y);c.transform(1,-.035,-.45,1,0,0);
   rect(-8,-22,w,110,'#1b28486b');rect(0,-27,w,98,'#253851');
   rect(0,-36,w,94,'#a9bfca');rect(2,-31,w,82,'#273d55');
   for(let i=6;i<w-x+80;i+=24){rect(i,-27,22,74,'#486581');rect(i,-27,2,74,'#64879e')}
   for(let i=22;i<w-x;i+=114){poly('#93d0dc',i,11,i+18,-6,i+28,-6,i+10,11,i+28,28,i+18,28);rect(i,59,48,6,'#ffc144');rect(i,-35,67,3,light)}
   c.restore();
   // Raised intake portals
   const gate=w-40;
   rect(gate-11,y-92,52,110,'#24334d');rect(gate-7,y-87,47,95,sea);rect(gate,y-77,40,82,'#10253a');rect(gate-5,y-72,4,62,light);
   rect(gate-19,y+5,63,28,'#304559');rect(gate-19,y+4,63,7,'#ffbb32');
  }
  for(const k of visibleTowers(s)){
   const [x,y]=coords[k],a=battle?77:86,b=battle?44:30,base=y+(battle?51:21);
   const points=(v:number)=>[x-a,base+v,x-a+28,base-b+v,x+a,base-b+v,x+a-28,base+v];
   for(const [dy,col] of [[14,'#192d4955'],[10,'#193249'],[6,sea],[0,'#d3e8ec'],[-3,'#f3faf7']] as const)poly(col,...points(dy));
   rect(x-a+12,base+3,27,3,light);
   const machine=equipment[k]??(k==='CUT'?'pol_peel':'inspection_pi');
   image('machine-'+machine,x-28,base-11,battle?95:79,battle?92:69);
  }
  // Safety bollards, illuminated lane guides and a striped bridge at each entry.
  for(let i=0;i<4;i++){
   const x=battle?651:700,y=(battle?207:151)+i*(battle?188:128);
   for(let j=0;j<4;j++){
    const u=x+25+j*18;poly('#ffbf35',u,y+60,u+10,y+60,u+4,y+69,u-6,y+69);
   }
   for(const u of [x-13,w-29]){
    rect(u-3,y+53,22,6,'#183451');rect(u,y+26,14,27,'#25374d');rect(u,y+29,14,8,'#f8b72d');rect(u,y+42,14,8,'#f8b72d');rect(u,y+24,14,4,light);
   }
  }
  const band=battle?68:9;
  rect(0,band,248,35,'#203752');rect(0,band,7,35,light);
  c.fillStyle='#fff';c.font='bold 18px Microsoft YaHei';c.fillText((mnt?'MNT   02':'TV   01')+'   /   '+(mnt?'模组工场':'面板工场'),18,band+24);
  texture.refresh();
 }
 return scene.add.image(0,0,key).setOrigin(0);
}
export const deck:Record<string,[number,number]>={REMOVE:[112,136],TAPE:[321,136],BD:[530,136],UV:[82,271],PEEL:[244,271],POL:[406,271],CUT:[568,271],BUBBLE:[112,406],BLACK:[321,406],FILM:[530,406],PI:[112,541],VI:[384,541],OC_VI:[321,541],LCM_VI:[530,541]};
export const line:Record<string,[number,number]>=Object.fromEntries(Object.entries(deck).map(([k,[x,y]])=>[k,[x,213+Math.round((y-136)/135)*186]]));
export function lamp(scene:Phaser.Scene,k:Step,x:number,y:number){
 return scene.add.circle(x-26,y,5,0x75ffe5).setStrokeStyle(2,0x263b50);
}
