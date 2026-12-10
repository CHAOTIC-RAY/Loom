// A comfortable timed breath cue, not a breathing test. No storage or network.
const segment=4000;
export const breathingCue=elapsed=>Math.floor(Math.max(0,elapsed)/segment)%2===0?'Breathe in gently':'Breathe out gently';
// Concentric, rounded flower silhouettes; the breathing phase stays legible without motion.
function breathFlower(){
 const ns='http://www.w3.org/2000/svg';
 const svgElement=(tag,attrs={})=>{
  const e=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  return e;
 };
 const n=60;
 const points=Array.from({length:n},(_,i)=>{
  const a=2*Math.PI*i/n-Math.PI/2, r=139+25*Math.cos(6*(a+Math.PI/2));
  return [200+r*Math.cos(a),200+r*Math.sin(a)];
 });
 const point=i=>points[(i+n)%n];
 const xy=p=>p.map(x=>x.toFixed(2)).join(' ');
 const path='M'+xy(point(0))+points.map((p,i)=>{
  const before=point(i-1),b=point(i+1),after=point(i+2);
  return 'C'+xy(p.map((x,j)=>x+(b[j]-before[j])/6))+' '+xy(b.map((x,j)=>x-(after[j]-p[j])/6))+' '+xy(b);
 }).join('')+'Z';
 const svg=svgElement('svg',{viewBox:'0 0 400 400','aria-hidden':'true',class:'loom-breath-art'});
 const defs=svgElement('defs');
 svg.append(defs);
 for(let i=0;i<7;i++){
  const id='loom-flower-ink-'+i;
  const gradient=svgElement('linearGradient',{id,x1:'6%',y1:'5%',x2:'83%',y2:'100%'});
  gradient.append(svgElement('stop',{offset:'0%',class:'loom-ink-start'}),svgElement('stop',{offset:'100%',class:'loom-ink-end'}));
  defs.append(gradient);
  const layer=svgElement('g',{class:'loom-flower-layer','data-depth':i});
  layer.style.setProperty('--layer-scale',String([1,.87,.74,.61,.48,.35,.23][i]));
  layer.style.setProperty('--layer-tilt',(i*3-12)+'deg');
  layer.style.setProperty('--layer-turn',(5+i*1.7)+'deg');
  layer.style.setProperty('--layer-delay',i*42+'ms');
  layer.append(svgElement('path',{d:path,fill:'url(#'+id+')',stroke:'var(--bloom-edge)','stroke-width':'1.5','vector-effect':'non-scaling-stroke'}));
  const colors=[['#f9e7ed','#efd6ee'],['#ffe4e8','#dfb0d5'],['#fbd4e2','#cf90bf'],['#f9bdd4','#bf74ac'],['#f5aac9','#ab5d98'],['#f49dc1','#935088'],['#ffe6e7','#df87ad']][i];
  gradient.children[0].style.stopColor=colors[0];gradient.children[1].style.stopColor=colors[1];
  svg.append(layer);
 }
 return svg;
}

export function mountPetalMeditation({node,add,button,primary,reduced=()=>false}){
 const root=node('div',null,'loom-meditation');
 const mark=node('div',null,'loom-meditation-bloom');mark.setAttribute('aria-hidden','true');
 mark.append(node('span',null,'loom-breath-halo'),breathFlower());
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
 choice.value='3';
 const label=Object.assign(node('label','Duration'),{htmlFor:choice.id});
 let started=0,elapsed=0,run=false,timer=0,done=false;
 const length=()=>Number(choice.value)*60000;
 const toggle=primary('Start',()=>{
  if(run){pause();return}
  if(done){elapsed=0;done=false;delete root.dataset.started}
  started=performance.now()-elapsed;run=true;
  root.dataset.started='true';
  timer=setInterval(tick,125);sync();tick();
 });
 const end=button('End session',()=>{
  pause();elapsed=0;done=false;delete root.dataset.started;sync();
 });
 function put(element,text){if(element.textContent!==text)element.textContent=text;}
 function sync(){
  const seconds=Math.ceil(Math.max(0,length()-elapsed)/1000);
  root.dataset.running=String(run);
  root.dataset.still=String(reduced());
  put(clock,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  put(cue,done?'Take a moment before you move on.':run?breathingCue(elapsed):elapsed>0?'Paused. Breathe naturally.':'Ready when you are.');
  put(toggle,run?'Pause':done?'Start again':elapsed?'Resume':'Start');
  choice.disabled=run||Boolean(elapsed&&!done);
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
 choice.addEventListener('change',()=>{elapsed=0;done=false;sync()});
 const settings=add(node('div',null,'loom-meditation-settings'),label,choice);
 const controls=add(node('div',null,'loom-meditation-controls'),toggle,end);
 const copy=add(node('div',null,'loom-meditation-copy'),cue,clock,settings,controls,
  node('p','Let the flower guide you, or go at your own pace. Pause if it feels uncomfortable.','loom-meditation-help'));
 add(root,mark,copy);
 sync();
 return {root,stop(){clearInterval(timer);timer=0;run=false;document.removeEventListener('visibilitychange',visibility)}};
}

