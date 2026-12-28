const tau=Math.PI*2,tick=50,confidence=8,settleMs=280;
const frames={tall:[144,280],portrait:[144,208],square:[192,176],wide:[280,144]};
export function frameNightScene(width,height){
 const ratio=width>0&&height>0?width/height:.7;
 return ratio<.57?'tall':ratio<.89?'portrait':ratio<1.47?'square':'wide';
}
const horizon=height=>Math.round(height*.59);
const backgrounds={
 beacon:['Last Light','A striped lighthouse casts a warm beam over the bay.'],
 aurora:['Northern Lights','Green ribbons of light above snow peaks and tall pines.'],
 balloon:['Twilight Flight','Three striped balloons drifting over rose-colored mist.'],
 dome:['Star Garden','A hilltop observatory beneath a violet sky.'],
 cabin:['Rain Cabin','A warmly lit cabin beneath a pastel moon, with trees and a dark lake.'],
 camp:['Ember Camp','A rose-colored tent beside glowing embers and a quiet lake.'],
 shore:['Moonlit Shore','A lantern at the end of a wooden dock under a lavender moon.'],
 quiet:['Quiet Room','A lamp, record player and wide window overlooking a quiet night.'],
};
const trackScene={
 window:'cabin',canopy:'cabin',rain:'cabin',thunder:'cabin',wind:'cabin',fan:'cabin',brown:'cabin',pink:'cabin',
 hearth:'camp',fire:'camp',fireplace:'camp',crackle:'camp',
 waves:'shore',wave:'shore',ocean:'shore',shore:'shore',meadow:'shore',
 keys:'quiet',pad:'quiet',bells:'quiet',strings:'quiet',guitar:'quiet',music:'quiet',piano:'quiet',chords:'quiet',
};
export const nightSceneIds=Object.freeze(['cabin','shore','camp','quiet','aurora','beacon','balloon','dome']);
export const nightSceneTitle=id=>backgrounds[id]?.[0]||'Quiet Sounds';
export function nextNightWallpaper(current,random=Math.random){
 const pool=nightSceneIds.filter(id=>id!==current);
 return pool[Math.floor(random()*pool.length)];
}
const order=nightSceneIds;
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const levelAt=(levels,id)=>levels?.get?.(id)??levels?.[id]??50;
const rainTracks=new Set(['window','canopy','rain','thunder']);
const list=(selected)=>Array.isArray(selected)||selected instanceof Set?[...selected]:
 selected&&typeof selected==='object'?Object.keys(selected).filter(id=>selected[id]):[];
const ambientFrom=({selected,levels})=>list(selected).reduce((max,id)=>rainTracks.has(id)?Math.max(max,clamp(Number(levelAt(levels,id))||0,0,100)/100):max,0);
export function pickNightScene({selected,levels}={},current=null,buffer=confidence){
 const scores=Object.fromEntries(order.map(id=>[id,0]));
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
export function firstNightScene(state,chosen){
 for(const id of chosen||[])
  if(list(state.selected).includes(id)&&Number(levelAt(state.levels,id))>0&&Object.hasOwn(trackScene,id))return trackScene[id];
 return pickNightScene(state);
}
const cueFor={
 thunder:nightSceneIds,beat:['quiet','cabin','shore','camp'],note:['quiet','cabin','shore','camp'],chord:['quiet','cabin','shore','camp'],music:['quiet','cabin','shore','camp'],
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
function ripples(ctx,t,kind,W,H){
 const shore=kind==='shore',rain=kind==='cabin',edge=horizon(H)+(shore?5:rain?24:15);
 const phase=kind==='shore'?1:2,center=W/2+(rain?-5:24);
 for(const [i,[start,y0,speed,phase0]] of water.entries()){
  const a=loop(t*phase+phase0),y=edge+y0*(H-edge),w=Math.round(2+a*(6+speed*11));
  const x=(i%3?start*W:center+pair(start*42)*(8+a*11))+(speed*8+2)*pair(tau*(t+phase0));
  const c=i%5?(shore?'#a8c8d0':'#b6a4c7'):(shore?'#dfbfdc':'#ffc3a1');
  box(ctx,x,y,w,1,c,pair(Math.PI*a)*(shore?.38:rain?.25:.32));
 }
}
function rain(ctx,t,amount,W,H){
 for(const [i,[phase,x0,depth,drift]] of drops.entries()){
  const u=loop(phase+t*(depth>.42?4:3)),y=-9+(H+14)*u,x=loop(x0+u*.24)*W;
  const a=(depth>.42?.26:.15)*pair(Math.PI*clamp(u*1.1))*(.25+amount*.75);
  const c=drift>.4?'#a3b1d3':'#c5a8c5';
  for(let j=0;j<(i%5?3:5);j++)box(ctx,x+j/2,y+j*2,1,i%5?1:2,c,a);
 }
 for(let i=0;i<8;i++){
  const a=loop(t*4+i*.161),x=(36+i*15)%W,y=horizon(H)+24+(i%4)*2,d=Math.round(a*7);
  box(ctx,x-d,y,2,1,'#aeb5d4',pair(Math.PI*a)*(.15+amount*.21));
  box(ctx,x+d,y,2,1,'#aeb5d4',pair(Math.PI*a)*(.15+amount*.21));
 }
}
function fire(ctx,t,cx,y){
 const lift=pair(tau*t*7)*1.6+pair(tau*t*11)*.8;
 const turn=2*pair(tau*t*5);
 const flame=(points,color,alpha)=>polygon(ctx,points.map(([x,dy])=>[cx+x,y+dy]),color,alpha);
 flame([[-4,0],[-5,-3],[-2,-7],[turn,-12+lift],[3,-7],[5,-3],[4,0]],'#d98778',.83);
 flame([[-2,0],[-3,-3],[turn+1,-9+lift],[3,-4],[3,0]],'#ffb883',.85);
 flame([[-1,0],[-1,-3],[turn+1,-5+lift],[2,-2],[2,0]],'#ffe5b0',.87);
 for(const [i,[start,drift,lift,tint]] of embers.entries()){
  const u=loop(start+t*(i%4?2:3)),x=cx+(drift-.44)*27*u+pair(tau*(u+t))*2,ey=y-4-u*(18+lift*19);
  box(ctx,x,ey,1+(tint>.95),1,tint>.57?'#ffe2ad':'#f5b69a',pair(Math.PI*u)*.65);
 }
}
function inside(ctx,t,cx,y0){
 const a=tau*t*3;
 box(ctx,cx-13+5*Math.cos(a),y0-6+2*pair(a),1,1,'#eac4bd',.65);
 box(ctx,cx-34,y0-25,2,3,'#ffddb0',.21+.06*pair(tau*t*4));
 for(const [q,x,y,a] of motes){
  const u=loop(t+q);box(ctx,cx-46+x*59+pair(tau*(t+q))*5,y0-32+y*29-u*18,1,1,'#e8c6cd',pair(Math.PI*u)*(.15+a*.19));
 }
}
export function paintNightScene(ctx,scene,elapsed,cues=[],now=elapsed,rainAmount=1,frame='portrait'){
 const [W,H]=frames[frame],cx=W/2,y0=horizon(H);
 ctx.clearRect(0,0,W,H);
 const t=loop(elapsed/12000);
 switch(scene){
  case 'cabin':ripples(ctx,t,scene,W,H);smoke(ctx,t,cx+4,y0-34,scene);if(rainAmount>0)rain(ctx,t,rainAmount,W,H);break;
  case 'camp':ripples(ctx,t,scene,W,H);smoke(ctx,t,cx+22,y0-4,scene);fire(ctx,t,cx+22,y0+8);break;
  case 'shore':ripples(ctx,t,scene,W,H);break;
  case 'beacon':{
   ripples(ctx,t,scene,W,H);
   const y=y0-33,dy=pair(t*tau)*9;
   polygon(ctx,[[cx-12,y],[W,y+dy-5],[W,y+dy+6]],'#ffdb99',.08+.04*pair(t*tau));
   break;
  }
  case 'aurora':ripples(ctx,t,scene,W,H);break;
  case 'dome':case 'balloon':
   for(const [x,y,q] of motes)box(ctx,x*W,y*y0*.64,1,1,'#fff5d6',.38+.35*pair((t*2+q)*tau));
   break;
  case 'quiet':inside(ctx,t,cx,y0);break;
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
   if(scene==='quiet'){box(ctx,cx-5,Math.round(H*.29)+1,42,Math.min(18,y0-Math.round(H*.29)-9),'#a993d2',pulse*.10);continue;}
   const center=Math.round(H*.31),radius=Math.round(H*.15);
   for(let y=center-radius;y<center+radius;y++){
    const curve=1-Math.abs((y-center)/radius);
    box(ctx,cx-41+Math.round((1-curve)*12),y,94-Math.round((1-curve)*24),1,'#a993d2',pulse*curve*.14);
   }
  }else if(group==='shore'){
   for(let i=0;i<7;i++)box(ctx,cx+4+i*7,y0+12+i*3,15+i,1,'#b9def1',pulse*.31);
  }else if(group==='camp'){
   box(ctx,cx+21,y0+1,3,7,'#ffd6a1',pulse*.3);
  }else if(group==='cabin'){
   box(ctx,cx-20,y0-10,8,7,'#ffce9f',pulse*.22);
  }else{
   box(ctx,cx-42,y0-24,16,1,'#ffe2bd',pulse*.32);
   box(ctx,cx-18,y0-5,11,1,'#eeb3c8',pulse*.25);
  }
 }
 ctx.globalAlpha=1;
}
export function mountNightScene({node=tag=>document.createElement(tag)}={}){
 const root=node('figure'),poster=node('img'),canvas=node('canvas');
 root.className='loom-night-scene';poster.className='loom-night-scene-poster';canvas.className='loom-night-scene-motion';
 root.setAttribute('role','img');poster.alt='';poster.decoding='async';
 let frame=frameNightScene(root.clientWidth,root.clientHeight);
 function size(){const [w,h]=frames[frame];poster.width=canvas.width=w;poster.height=canvas.height=h;root.dataset.frame=frame;}
 size();
 canvas.setAttribute('aria-hidden','true');root.append(poster,canvas);
 const context=canvas.getContext?.('2d');if(context)context.imageSmoothingEnabled=false;
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 let current=null,next=null,playing=false,raf=0,switchTimer=0,alive=true,last=0,zero=0;
 let cues=[],rainAmount=0,loadVersion=0,fadeOut=null,fadePoster=null;
 const preparedAssets=new Map();
 const reduced=()=>preference.matches||document.documentElement.dataset.reduced==='true';
 const canAnimate=()=>alive&&playing&&context&&!document.hidden&&!reduced();
 function cancelMotion(){if(raf)cancelAnimationFrame(raf);raf=0;context?.clearRect(0,0,canvas.width,canvas.height);cues=[];}
 function render(now){
  if(!current)return;
  cues=cues.filter(({kind,at})=>now-at<cueLength[kind]);
  paintNightScene(context,current,now-zero,cues,now,rainAmount,frame);last=now;
 }
 function animate(now){
  raf=0;
  if(!canAnimate()){cancelMotion();return;}
  if(now-last>=tick)render(now);
  raf=requestAnimationFrame(animate);
 }
 function syncMotion(){
  if(!canAnimate()){cancelMotion();finishFade();return;}
  if(!raf){last=-Infinity;raf=requestAnimationFrame(animate);}
 }
 const asset=(id,format)=>new URL('./assets/night-scene/'+id+'-'+format+'.webp',import.meta.url).href;
 function prepare(url){
  if(preparedAssets.has(url))return preparedAssets.get(url).ready;
  const image=new Image();image.src=url;
  const ready=(typeof image.decode==='function'?image.decode():Promise.resolve()).catch(error=>{
   preparedAssets.delete(url);throw error;
  });
  preparedAssets.set(url,{image,ready});
  return ready;
 }
 function warmFrame(){
  if(typeof Image==='function')for(const id of order)void prepare(asset(id,frame)).catch(()=>{});
 }
 function finishFade(){
  fadeOut?.cancel();fadeOut=null;fadePoster?.remove();fadePoster=null;
 }
 function show(id,url=asset(id,frame)){
  current=id;root.dataset.scene=id;
  root.setAttribute('aria-label',backgrounds[id].join('. '));
  if(poster.src!==url)poster.src=url;
  if(context&&canAnimate())render(performance.now());
 }
 function crossfade(id,version){
  if(!canAnimate()||typeof Image!=='function'||!poster.complete||!poster.animate){
   next=null;show(id);return;
  }
  const url=asset(id,frame);
  prepare(url).then(()=>{
   if(!alive||version!==loadVersion)return;
   next=null;
   if(!canAnimate()){show(id,url);return;}
   finishFade();
   const old=node('img');old.className='loom-night-scene-poster loom-night-scene-outgoing';
   old.alt='';old.setAttribute('aria-hidden','true');
   old.src=poster.currentSrc||poster.src;
   root.append(old);fadePoster=old;
   show(id,url);
   const transition=old.animate([{opacity:1},{opacity:0}],{duration:1120,easing:'ease-in-out',fill:'forwards'});
   fadeOut=transition;
   transition.finished.then(()=>{
    if(fadeOut===transition){old.remove();fadePoster=null;fadeOut=null;}
   },()=>{});
  },()=>{
   // Keep the current art if the next local asset did not load.
   if(version===loadVersion)next=null;
  });
 }
 function update(state={}){
  if(!alive)return;
  const started=Boolean(state.playing)&&list(state.selected).some(id=>Number(levelAt(state.levels,id))>0);
  rainAmount=ambientFrom(state);
  if(started&&!playing)zero=performance.now();
  playing=started;
  const choice=Object.hasOwn(backgrounds,state.sceneOverride)?state.sceneOverride:pickNightScene(state,current);
  if(!current){show(choice);warmFrame();}
  else if(choice===current){
   if(next)loadVersion++;
   if(switchTimer)clearTimeout(switchTimer);next=null;switchTimer=0;
  }else if(choice!==next){
   if(switchTimer)clearTimeout(switchTimer);
   const version=++loadVersion;
   next=choice;
   if(state.onCue)crossfade(choice,version);
   else switchTimer=setTimeout(()=>{switchTimer=0;crossfade(choice,version);},settleMs);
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
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  const choice=frameNightScene(root.clientWidth,root.clientHeight);
  if(choice===frame)return;
  frame=choice;size();
  if(switchTimer)clearTimeout(switchTimer);switchTimer=0;
  loadVersion++;const target=next||current;next=null;finishFade();if(target)show(target);warmFrame();
 }):null;
 observer?.observe(root);
 preference.addEventListener?.('change',syncMotion);
 document.addEventListener('visibilitychange',syncMotion);
 return {root,update,cue,destroy(){
  if(!alive)return;
  alive=false;loadVersion++;observer?.disconnect();cancelMotion();finishFade();preparedAssets.clear();if(switchTimer)clearTimeout(switchTimer);
  preference.removeEventListener?.('change',syncMotion);
  document.removeEventListener('visibilitychange',syncMotion);
 }};
}
