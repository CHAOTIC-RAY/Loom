// A comfortable timed breath cue, not a breathing test. No storage or network.
const segment=4000;
export const breathingCue=elapsed=>Math.floor(Math.max(0,elapsed)/segment)%2===0?'Breathe in gently':'Breathe out gently';
// Shared cubic topology makes a rose, lotus, and daisy one continuous silhouette.
const wave=2*Math.PI, pointCount=72, formTime=segment*2;
const forms=[
 {lobe:6,radius:v=>114+50*v,glow:'#efadd0',inks:[
  ['#f9e7ed','#efd6ee'],['#ffe4e8','#dfb0d5'],['#fbd4e2','#cf90bf'],['#f9bdd4','#bf74ac'],
  ['#f5aac9','#ab5d98'],['#f49dc1','#935088'],['#ffe6e7','#df87ad']
 ]},
 {lobe:5,radius:v=>103+71*v**1.85,glow:'#aa9dff',inks:[
  ['#eeecff','#dbd5f8'],['#e7e3ff','#bab2f4'],['#dcd2fc','#9b8ddd'],['#cfc2fb','#806dca'],
  ['#c1acfa','#6d57b1'],['#af98fa','#55439a'],['#f0eaff','#8270cd']
 ]},
 {lobe:9,radius:v=>118+44*v**.72,glow:'#6fd4b9',inks:[
  ['#effaf0','#d3f1e8'],['#e2f8e9','#b4e7db'],['#c9f4d9','#91d7c7'],['#b4eace','#66bda9'],
  ['#9fe1be','#50a594'],['#89d7ad','#397d74'],['#f8ffd9','#8ccb9d']
 ]}
];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const mix=(a,b,t)=>a+(b-a)*t;
const mixInk=(a,b,t)=>a.map((v,i)=>Math.round(mix(v,b[i],t))).join(',');
function cubicCoordinates({lobe,radius}){
 const points=Array.from({length:pointCount},(_,i)=>{
  const theta=wave*i/pointCount, a=theta-Math.PI/2;
  const r=radius(.5+.5*Math.cos(lobe*theta));
  return [200+r*Math.cos(a),200+r*Math.sin(a)];
 });
 const at=i=>points[(i+pointCount)%pointCount];
 const coords=points[0].slice();
 for(const [i,p] of points.entries()){
  const before=at(i-1),b=at(i+1),after=at(i+2);
  coords.push(p[0]+(b[0]-before[0])/6,p[1]+(b[1]-before[1])/6,
   b[0]-(after[0]-p[0])/6,b[1]-(after[1]-p[1])/6,b[0],b[1]);
 }
 return coords;
}
const frames=forms.map(f=>({
 coords:cubicCoordinates(f),glow:rgb(f.glow),inks:f.inks.flat().map(rgb)
}));
export function flowerFrame(elapsed=0){
 const position=(Number.isFinite(elapsed)?Math.max(0,elapsed):0)/formTime;
 const part=position%frames.length, i=Math.floor(part), fraction=part-i;
 const t=fraction*fraction*(3-2*fraction);
 const a=frames[i],b=frames[(i+1)%frames.length];
 const coord=k=>mix(a.coords[k],b.coords[k],t).toFixed(1);
 let d='M'+coord(0)+' '+coord(1);
 for(let k=2;k<a.coords.length;k+=6)d+='C'+coord(k)+' '+coord(k+1)+' '+coord(k+2)+' '+coord(k+3)+' '+coord(k+4)+' '+coord(k+5);
 return {d:d+'Z',colors:a.inks.map((v,k)=>'rgb('+mixInk(v,b.inks[k],t)+')'),glow:'rgba('+mixInk(a.glow,b.glow,t)+',.55)'};
}
let drawn=0;
function breathFlower(){
 const prefix='loom-breath-'+(++drawn)+'-';
 const ns='http://www.w3.org/2000/svg';
 const svgElement=(tag,attrs={})=>{
  const e=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  return e;
 };
 const svg=svgElement('svg',{viewBox:'0 0 400 400','aria-hidden':'true',focusable:'false',class:'loom-breath-art'});
 const defs=svgElement('defs'), outlineId=prefix+'outline';
 const outline=svgElement('path',{id:outlineId,class:'loom-flower-outline','vector-effect':'non-scaling-stroke'});
 const stops=[];
 defs.append(outline);
 svg.append(defs);
 for(let i=0;i<7;i++){
  const id=prefix+'ink-'+i;
  const gradient=svgElement('linearGradient',{id,x1:'6%',y1:'5%',x2:'83%',y2:'100%'});
  for(const offset of ['0%','100%']){const stop=svgElement('stop',{offset});stops.push(stop);gradient.append(stop);}
  defs.append(gradient);
  const layer=svgElement('g',{class:'loom-flower-layer','data-depth':i});
  layer.style.setProperty('--layer-scale',String([1,.87,.74,.61,.48,.35,.23][i]));
  layer.style.setProperty('--layer-tilt',(i*3-12)+'deg');
  layer.style.setProperty('--layer-turn',(5+i*1.7)+'deg');
  layer.style.setProperty('--layer-delay',i*42+'ms');
  layer.append(svgElement('use',{href:'#'+outlineId,fill:'url(#'+id+')',stroke:'var(--bloom-edge)','stroke-width':'1.5'}));
  svg.append(layer);
 }
 return {svg,outline,stops};
}
function paintFlower({outline,stops},mark,elapsed){
 const {d,colors,glow}=flowerFrame(elapsed);
 if(outline.getAttribute('d')!==d)outline.setAttribute('d',d);
 stops.forEach((stop,i)=>{if(stop.getAttribute('stop-color')!==colors[i])stop.setAttribute('stop-color',colors[i]);});
 if(mark.style.getPropertyValue('--loom-shift-glow')!==glow)mark.style.setProperty('--loom-shift-glow',glow);
}

// Resume is scoped to the current app process, never exported or sent.
const pausedSessions=new Map();
export function pendingMeditation(role){
 const previous=pausedSessions.get(role);
 if(!previous||Date.now()-previous.at>=30*60000){pausedSessions.delete(role);return null}
 return previous;
}
export function mountPetalMeditation({node,add,button,primary,reduced=()=>false,role='owner',privateMode=false}){
 const resume=privateMode?null:pendingMeditation(role);
 pausedSessions.delete(role);
 let pace=resume?.pace??4;
 const root=node('div',null,'loom-meditation');
 const mark=node('div',null,'loom-meditation-bloom');mark.setAttribute('aria-hidden','true');
 const art=breathFlower();
 mark.append(node('span',null,'loom-breath-halo'),art.svg);
 for(let i=0;i<4;i++){
  const mote=node('span',null,'loom-breath-mote');
  mote.style.setProperty('--mote-delay',(-i*2)+'s');mark.append(mote);
 }
 const cue=node('p','Ready when you are.','loom-meditation-cue');
 cue.setAttribute('role','status');
 const clock=node('p','3:00','loom-meditation-time');
 clock.setAttribute('aria-label','Time remaining');
 const choice=node('select');choice.id='loom-meditation-duration';choice.name='meditation-duration';
 for(const n of [1,3,5]){
  const opt=node('option',n===1?'1 minute':n+' minutes');
  opt.value=String(n);choice.append(opt);
 }
 choice.value=resume?.minutes??'3';
 choice.hidden=true;
 const settings=node('div',null,'loom-meditation-settings');
 function options(label,values,unit,pick){
  const row=node('div',null,'loom-breath-options');
  row.setAttribute('role','group');row.setAttribute('aria-label',label);
  for(const value of values){
   const item=button(value+unit,()=>pick(value),'loom-breath-choice');
   item.dataset.value=String(value);
   row.append(item);
  }
  settings.append(add(node('div',null,'loom-breath-row'),node('span',label),row));
  return row;
 }
 const durations=options('Duration',[1,3,5],' min',n=>{choice.value=String(n);reset()});
 const speeds=options('In / out',[3,4,5],' sec',n=>{pace=n;reset()});
 settings.append(choice);
 const progress=node('span',null,'loom-breath-progress');
 progress.setAttribute('aria-hidden','true');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const still=()=>motion.matches||reduced();
 let started=0,elapsed=resume?.elapsed??0,run=false,timer=0,done=false,frame=0,painted=-1;
 if(elapsed)root.dataset.started='true';
 function rhythm(){
  root.style.setProperty('--breath-cycle',2*pace+'s');
  root.style.setProperty('--breath-offset',-elapsed+'ms');
 }
 rhythm();
 const phase=ms=>ms*segment/(pace*1000);
 function paintAt(ms){
  // All seven layers reference one path. Quantize its shape/color updates to 30 fps;
  // CSS still drives the independently eased breathing scale and drift.
  const step=Math.floor(ms*30/1000);
  if(step===painted)return;
  painted=step;paintFlower(art,mark,step*1000/30);
 }
 function updateArt(now){
  frame=0;
  if(!run||still())return;
  paintAt(phase(Math.max(0,Math.min(length(),now-started))));
  frame=requestAnimationFrame(updateArt);
 }
 function cancelArt(){if(frame)cancelAnimationFrame(frame);frame=0;}
 function syncArt(){
  const staticArt=still();
  root.dataset.still=String(staticArt);
  if(run&&!staticArt){if(!frame)frame=requestAnimationFrame(updateArt);}
  else {cancelArt();paintAt(staticArt||!root.dataset.started?0:phase(elapsed));}
 }
 const length=()=>Number(choice.value)*60000;
 const toggle=primary('Start',()=>{
  if(run){pause();return}
  if(done)reset();
  started=performance.now()-elapsed;run=true;
  root.dataset.started='true';
  timer=setInterval(tick,125);sync();tick();
 });
 function reset(){
  run=false;clearInterval(timer);timer=0;elapsed=0;done=false;
  delete root.dataset.started;rhythm();sync();
 }
 const end=button('End session',()=>{reset();toggle.focus({preventScroll:true})});
 function put(element,text){if(element.textContent!==text)element.textContent=text;}
 function sync(){
  const seconds=Math.ceil(Math.max(0,length()-elapsed)/1000);
  root.dataset.running=String(run);
  syncArt();
  put(clock,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  put(cue,done?'Take a moment before you move on.':run?breathingCue(phase(elapsed)):elapsed>0?'Paused. Breathe naturally.':'Ready when you are.');
  put(toggle,run?'Pause':done?'Start again':elapsed?'Resume':'Start');
  choice.disabled=run||Boolean(elapsed&&!done);
  settings.hidden=choice.disabled;
  progress.hidden=!choice.disabled;
  progress.style.setProperty('--elapsed',Math.floor(1000*elapsed/length())/10+'%');
  if(!settings.hidden){
   for(const option of durations.children)option.setAttribute('aria-pressed',String(option.dataset.value===choice.value));
   for(const option of speeds.children)option.setAttribute('aria-pressed',String(Number(option.dataset.value)===pace));
  }
  put(end,done?'Reset':'End session');
  end.hidden=!run&&!elapsed;
 }
 function tick(){
  elapsed=Math.min(length(),performance.now()-started);
  if(elapsed>=length()){
   done=true;run=false;clearInterval(timer);timer=0;delete root.dataset.started;
  }
  sync();
 }
 function pause(){
  if(run)elapsed=Math.min(length(),performance.now()-started);
  run=false;clearInterval(timer);timer=0;sync();
 }
 const visibility=()=>{if(document.hidden&&run)pause()};
 document.addEventListener('visibilitychange',visibility);
 motion.addEventListener('change',syncArt);
 choice.addEventListener('change',reset);
 const controls=add(node('div',null,'loom-meditation-controls'),toggle,end);
 const copy=add(node('div',null,'loom-meditation-copy'),cue,clock,settings,progress,controls,
  node('p','Follow the flower or breathe at your own pace. Pause if it feels uncomfortable.','loom-meditation-help'));
 add(root,mark,copy);
 sync();
 return {root,stop(){
  if(run)elapsed=Math.min(length(),performance.now()-started);
  if(!privateMode&&elapsed>0&&elapsed<length())pausedSessions.set(role,{elapsed,pace,minutes:choice.value,at:Date.now()});
  if(!privateMode)globalThis.dispatchEvent?.(new Event('loom:meditation-stop'));
  clearInterval(timer);timer=0;run=false;cancelArt();
  root.dataset.running='false';
  document.removeEventListener('visibilitychange',visibility);
  motion.removeEventListener('change',syncArt);
 }};
}

