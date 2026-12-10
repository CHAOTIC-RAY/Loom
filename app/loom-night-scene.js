const W=192,H=120,tau=Math.PI*2,tick=50,confidence=8,settleMs=280;
const backgrounds={
 cabin:['Rain Cabin','A warmly lit cabin beneath a pastel moon, with trees and a dark lake.'],
 camp:['Ember Camp','A rose-colored tent beside glowing embers and a quiet lake.'],
 shore:['Moonlit Shore','A lantern at the end of a wooden dock under a lavender moon.'],
 quiet:['Quiet Room','A lamp, record player and wide window overlooking a quiet night.'],
};
const trackScene={
 window:'cabin',canopy:'cabin',rain:'cabin',thunder:'cabin',wind:'cabin',fan:'cabin',brown:'cabin',
 hearth:'camp',fire:'camp',fireplace:'camp',crackle:'camp',
 waves:'shore',wave:'shore',ocean:'shore',shore:'shore',meadow:'shore',
 keys:'quiet',pad:'quiet',bells:'quiet',music:'quiet',piano:'quiet',chords:'quiet',
};
const order=['cabin','shore','camp','quiet'];
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const levelAt=(levels,id)=>levels?.get?.(id)??levels?.[id]??50;
const rainTracks=new Set(['window','canopy','rain','thunder']);
const list=(selected)=>Array.isArray(selected)||selected instanceof Set?[...selected]:
 selected&&typeof selected==='object'?Object.keys(selected).filter(id=>selected[id]):[];
const ambientFrom=({selected,levels})=>list(selected).reduce((max,id)=>rainTracks.has(id)?Math.max(max,clamp(Number(levelAt(levels,id))||0,0,100)/100):max,0);
export function pickNightScene({selected,levels}={},current=null,buffer=confidence){
 const scores={cabin:0,shore:0,camp:0,quiet:0};
 for(const id of list(selected)){
  if(!Object.hasOwn(trackScene,id))continue;
  const level=Number(levelAt(levels,id));
  if(Number.isFinite(level))scores[trackScene[id]]=Math.max(scores[trackScene[id]],clamp(level,0,100));
 }
 let best=order[0];
 for(const id of order)if(scores[id]>scores[best])best=id;
 if(!scores[best])return 'quiet';
 if(Object.hasOwn(scores,current)&&scores[current]>0&&scores[best]-scores[current]<buffer)return current;
 return best;
}
const cueFor={
 thunder:['cabin','shore','camp','quiet'],beat:['quiet','cabin','shore','camp'],note:['quiet','cabin','shore','camp'],chord:['quiet','cabin','shore','camp'],music:['quiet','cabin','shore','camp'],
 wave:['shore'],swells:['shore'],ember:['camp'],fire:['camp'],
};
const cueLength={thunder:880,wave:960,swells:960,ember:760,fire:760,beat:570,note:570,chord:730,music:570};
const smooth=v=>v*v*(3-2*v);
const pair=Math.sin;
export function nightSceneCueEnvelope(kind,elapsed,strength=1){
 const duration=cueLength[kind]??0;
 if(elapsed<0||elapsed>=duration)return 0;
 const climb=kind==='thunder'?225:kind==='wave'||kind==='swells'?360:130;
 const phase=elapsed<climb?elapsed/climb:(duration-elapsed)/(duration-climb);
 return smooth(clamp(phase))*clamp(strength);
}
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const slots=(n,seed)=>{
 const rand=random(seed);return Array.from({length:n},()=>[rand(),rand(),rand(),rand()]);
};
const drops=slots(68,587),puffs=slots(16,172),water=slots(32,831),motes=slots(19,278),embers=slots(21,312);
const loop=(x)=>(x%1+1)%1;
function box(ctx,x,y,w,h,col,alpha){
 ctx.fillStyle=col;ctx.globalAlpha=clamp(alpha);ctx.fillRect(Math.round(x),Math.round(y),w,h);
}
function polygon(ctx,points,col,alpha){
 ctx.fillStyle=col;ctx.globalAlpha=clamp(alpha);ctx.beginPath();
 points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));
 ctx.closePath();ctx.fill();
}
function smoke(ctx,t,originX,originY,kind){
 const camp=kind==='camp';
 for(const [i,[base,drift,girth,tint]] of puffs.entries()){
  const u=loop(t*(i%6===0?2:1)+base),v=pair(Math.PI*u);
  const x=originX+u*21+(drift-.5)*u*8+pair(tau*(t+base))*u*2,y=originY-u*(camp?29:23);
  const w=Math.round(2+u*4+girth),color=tint>.6?'#d5b5bf':'#a290be';
  box(ctx,x,y,w,2,color,v*(camp?.28:.27));
  box(ctx,x+1,y-1,w-1,1,color,v*.18);
 }
}
function ripples(ctx,t,kind){
 const shore=kind==='shore',rain=kind==='cabin',edge=shore?81:rain?105:110;
 const phase=kind==='shore'?1:2,center=shore?134:rain?55:132;
 for(const [i,[start,y0,speed,phase0]] of water.entries()){
  const a=loop(t*phase+phase0),y=edge+y0*(H-edge),w=Math.round(2+a*(6+speed*11));
  const x=(i%3?start*W:center+pair(start*42)*(8+a*11))+(speed*8+2)*pair(tau*(t+phase0));
  const c=i%5?(shore?'#a8c8d0':'#b6a4c7'):(shore?'#dfbfdc':'#ffc3a1');
  box(ctx,x,y,w,1,c,pair(Math.PI*a)*(shore?.38:rain?.25:.32));
 }
}
function rain(ctx,t,amount){
 for(const [i,[phase,x0,depth,drift]] of drops.entries()){
  const u=loop(phase+t*(depth>.42?4:3)),y=-9+(H+14)*u,x=loop(x0+u*.24)*W;
  const a=(depth>.42?.26:.15)*pair(Math.PI*clamp(u*1.1))*(.25+amount*.75);
  const c=drift>.4?'#a3b1d3':'#c5a8c5';
  for(let j=0;j<(i%5?3:5);j++)box(ctx,x+j/2,y+j*2,1,i%5?1:2,c,a);
 }
 for(let i=0;i<8;i++){
  const a=loop(t*4+i*.161),x=(36+i*15)%W,y=110+(i%4)*2,d=Math.round(a*7);
  box(ctx,x-d,y,2,1,'#aeb5d4',pair(Math.PI*a)*(.15+amount*.21));
  box(ctx,x+d,y,2,1,'#aeb5d4',pair(Math.PI*a)*(.15+amount*.21));
 }
}
function fire(ctx,t){
 const lift=pair(tau*t*7)*1.6+pair(tau*t*11)*.8;
 const turn=2*pair(tau*t*5);
 polygon(ctx,[[123,101],[120,98],[126,92],[128+turn,88+lift],[132+turn,82+lift],
  [134,92],[140,96],[139,101]],'#d98778',.83);
 polygon(ctx,[[126,101],[125,98],[128,93],[131+turn,87+lift],[133,93],[136,97],[135,101]],'#ffb883',.85);
 polygon(ctx,[[129,101],[128,98],[130,94+lift],[132,91+lift],[134,96],[134,101]],'#ffe5b0',.87);
 for(const [i,[start,drift,lift,tint]] of embers.entries()){
  const u=loop(start+t*(i%4?2:3)),x=131+(drift-.44)*27*u+pair(tau*(u+t))*2,y=96-u*(18+lift*19);
  box(ctx,x,y,1+(tint>.95),1,tint>.57?'#ffe2ad':'#f5b69a',pair(Math.PI*u)*.65);
 }
}
function inside(ctx,t){
 const a=tau*t*3;
 box(ctx,61+5*Math.cos(a),82+2*pair(a),1,1,'#eac4bd',.65);
 box(ctx,31,69,2,3,'#ffddb0',.21+.06*pair(tau*t*4));
 for(const [q,x,y,a] of motes){
  const u=loop(t+q);box(ctx,14+x*59+pair(tau*(t+q))*5,65+y*29-u*18,1,1,'#e8c6cd',pair(Math.PI*u)*(.15+a*.19));
 }
}
export function paintNightScene(ctx,scene,elapsed,cues=[],now=elapsed,rainAmount=1){
 ctx.clearRect(0,0,W,H);
 const t=loop(elapsed/12000);
 switch(scene){
  case 'cabin':ripples(ctx,t,scene);smoke(ctx,t,106,37,scene);if(rainAmount>0)rain(ctx,t,rainAmount);break;
  case 'camp':ripples(ctx,t,scene);smoke(ctx,t,131,87,scene);fire(ctx,t);break;
  case 'shore':ripples(ctx,t,scene);break;
  case 'quiet':inside(ctx,t);break;
 }
 const pulses=new Map();
 for(const {kind,at,strength} of cues){
  if(!cueFor[kind]?.includes(scene))continue;
  const group=kind==='thunder'?'thunder':scene;
  const pulse=nightSceneCueEnvelope(kind,now-at,strength);
  if(pulse>0)pulses.set(group,Math.max(pulses.get(group)??0,pulse));
 }
 for(const [group,pulse] of pulses){
  if(group==='thunder'){
   // A low-opacity sky bloom at the audible swell, never a white flash.
   if(scene==='quiet'){box(ctx,108,20,47,35,'#a993d2',pulse*.10);continue;}
   for(let y=8;y<63;y++){
    const curve=1-Math.abs((y-36)/29);
    box(ctx,45+Math.round((1-curve)*19),y,147-Math.round((1-curve)*36),1,'#a993d2',pulse*curve*.14);
   }
  }else if(group==='shore'){
   for(let i=0;i<7;i++)box(ctx,82+i*7,85+i*3,15+i,1,'#b9def1',pulse*.31);
  }else if(group==='camp'){
   box(ctx,130,92,3,7,'#ffd6a1',pulse*.3);
  }else if(group==='cabin'){
   box(ctx,66,78,24,7,'#ffce9f',pulse*.22);
  }else{
   box(ctx,22,66,22,1,'#ffe2bd',pulse*.32);
   box(ctx,58,81,10,1,'#eeb3c8',pulse*.25);
  }
 }
 ctx.globalAlpha=1;
}
export function mountNightScene({node=tag=>document.createElement(tag)}={}){
 const root=node('figure'),poster=node('img'),canvas=node('canvas');
 root.className='loom-night-scene';poster.className='loom-night-scene-poster';canvas.className='loom-night-scene-motion';
 root.setAttribute('role','img');poster.alt='';poster.decoding='async';
 poster.width=canvas.width=W;poster.height=canvas.height=H;
 canvas.setAttribute('aria-hidden','true');root.append(poster,canvas);
 const context=canvas.getContext?.('2d');if(context)context.imageSmoothingEnabled=false;
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 let current=null,next=null,playing=false,raf=0,switchTimer=0,alive=true,last=0,zero=0;
 let cues=[],rainAmount=0;
 const reduced=()=>preference.matches||document.documentElement.dataset.reduced==='true';
 const canAnimate=()=>alive&&playing&&context&&!document.hidden&&!reduced();
 function cancelMotion(){if(raf)cancelAnimationFrame(raf);raf=0;context?.clearRect(0,0,W,H);cues=[];}
 function render(now){
  if(!current)return;
  cues=cues.filter(({kind,at})=>now-at<cueLength[kind]);
  paintNightScene(context,current,now-zero,cues,now,rainAmount);last=now;
 }
 function animate(now){
  raf=0;
  if(!canAnimate()){cancelMotion();return;}
  if(now-last>=tick)render(now);
  raf=requestAnimationFrame(animate);
 }
 function syncMotion(){
  if(!canAnimate()){cancelMotion();return;}
  if(!raf){last=-Infinity;raf=requestAnimationFrame(animate);}
 }
 function show(id){
  current=id;root.dataset.scene=id;
  root.setAttribute('aria-label',backgrounds[id].join('. '));
  poster.src=new URL('./assets/night-scene/'+id+'.webp',import.meta.url).href;
  if(context&&canAnimate())render(performance.now());
 }
 function update(state={}){
  if(!alive)return;
  const started=Boolean(state.playing)&&list(state.selected).some(id=>Number(levelAt(state.levels,id))>0);
  rainAmount=ambientFrom(state);
  if(started&&!playing)zero=performance.now();
  playing=started;
  const choice=pickNightScene(state,current);
  if(!current)show(choice);
  else if(choice===current){
   if(switchTimer)clearTimeout(switchTimer);next=null;switchTimer=0;
  }else if(choice!==next){
   if(switchTimer)clearTimeout(switchTimer);
   next=choice;switchTimer=setTimeout(()=>{show(next);next=null;switchTimer=0;},settleMs);
  }
  syncMotion();
 }
 function cue({kind,at=performance.now(),strength=1}={}){
  if(!canAnimate()||!Object.hasOwn(cueFor,kind)||!Number.isFinite(at)||!Number.isFinite(strength)||strength<=0)return false;
  const now=performance.now();
  if(at<now-150||at>now+6000)return false;
  cues=[...cues.slice(-7),{kind,at,strength:clamp(strength)}];
  if(at<=now)render(now);
  else syncMotion();
  return true;
 }
 preference.addEventListener?.('change',syncMotion);
 document.addEventListener('visibilitychange',syncMotion);
 return {root,update,cue,destroy(){
  if(!alive)return;
  alive=false;cancelMotion();if(switchTimer)clearTimeout(switchTimer);
  preference.removeEventListener?.('change',syncMotion);
  document.removeEventListener('visibilitychange',syncMotion);
 }};
}
