const tracks=[
 {id:'window',name:'Window Rain',detail:'Light, steady rainfall',tone:'rain',level:65,pan:-.18},
 {id:'canopy',name:'Canopy Rain',detail:'Low, leafy patter',tone:'rain',level:50,pan:.18},
 {id:'keys',name:'Moonlit Keys',detail:'Soft notes with a long decay',tone:'music',level:45,pan:-.12},
 {id:'pad',name:'Dusk Chords',detail:'Slow, warm ambient chords',tone:'music',level:40,pan:.12}
];
const sampleRate=16000, fadeMs=6000, levelScale=.42, TAU=2*Math.PI;
const timers=[0,15,30,45,60,90];

function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function rainBuffer(id){
 const rand=random(id==='window'?314159:271828);
 const length=12*sampleRate, overlap=sampleRate/2, data=new Float32Array(length+overlap);
 let low=0,shade=0,drop=0,ring=0,high=0;
 const windowRain=id==='window';
 for(let i=0;i<data.length;i++){
  const white=rand()*2-1;
  low+=(white-low)*(windowRain?.36:.19);
  shade+=(low-shade)*.04;
  if(rand()<(windowRain?.006:.003))drop+=(.17+rand()*.9)*(rand()>.45?1:-1);
  high+=(white-high)*.58;
  ring=.974*ring+.026*drop;
  drop*=windowRain?.964:.98;
  const swell=.86+.12*Math.sin(TAU*i/(length*.57))+.04*Math.cos(TAU*i/(length*.23));
  data[i]=(low*.26+shade*.39+ring*.15+high*drop*(windowRain?.23:.38))*swell;
 }
 // Join equal, neighbouring samples rather than splicing abruptly at the loop seam.
 const loop=data.subarray(0,length);
 for(let i=0;i<overlap;i++){
  const w=.5-.5*Math.cos(Math.PI*i/overlap);
  loop[i]=data[i+length]*(1-w)+data[i]*w;
 }
 return loop;
}
const toneFrequency=n=>440*2**((n-69)/12);
function shape(seconds,curve){
 return Float32Array.from({length:Math.round(seconds*sampleRate)},(_,i)=>curve(i/sampleRate,seconds));
}
function addTone(data,n,start,volume,envelope,partials){
 const len=data.length, begin=Math.round(start*sampleRate);
 for(const [ratio,weight] of partials){
  const step=TAU*toneFrequency(n)*ratio/sampleRate, strength=volume*weight;
  let sin=0,cos=1,ds=Math.sin(step),dc=Math.cos(step),at=begin;
  for(let i=0;i<envelope.length;i++){
   if(at===len)at=0;
   data[at++]+=strength*envelope[i]*sin;
   const next=sin*dc+cos*ds;
   cos=cos*dc-sin*ds;sin=next;
  }
 }
}
function musicBuffer(id){
 const data=new Float32Array(24*sampleRate);
 const chords=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,60]];
 if(id==='pad'){
  const swell=shape(8.1,(t,d)=>Math.sin(Math.PI*t/d)**1.45);
  chords.forEach((chord,i)=>chord.forEach((n,j)=>addTone(data,n,i*6+j*.16,j===0?.074:.036,swell,[[1,1],[1.002,.21],[2,.13]])));
 }else{
  const pluck=(t,d)=>Math.min(1,t/.04)*Math.exp(-.82*t)*Math.min(1,(d-t)/.42);
  const main=shape(3.4,pluck),echo=shape(2.4,pluck);
  const melody=[[0,64],[2.9,67],[6.1,60],[9.8,64],[12.4,57],[15.2,60],[18.1,62],[21.2,67]];
  melody.forEach(([at,n],i)=>{
   addTone(data,n,at,i%2===0?.13:.105,main,[[1,1],[2,.23],[3,.076]]);
   addTone(data,n,at+.48,.018,echo,[[1,1],[2,.14]]);
  });
 }
 return data;
}

export function renderNightTrack(id){
 if(!tracks.some(t=>t.id===id))throw new RangeError('Unknown Night Sounds layer');
 return {sampleRate,samples:id==='window'||id==='canopy'?rainBuffer(id):musicBuffer(id)};
}

export function createNightMixer({
 makeContext=()=>{const Context=globalThis.AudioContext||globalThis.webkitAudioContext;return new Context();},
 now=()=>Date.now(),after=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id)
}={}){
 const selected=new Set(['window','pad']),levels=new Map(tracks.map(x=>[x.id,x.level]));
 const buffers=new Map(),voices=new Map(),listeners=new Set();
 let context,master,timer=null,deadline=0,minutes=0,playing=false,starting=false,version=0,error='';
 const read=()=>({playing,starting,error,deadline,minutes,active:selected.size,selected:new Set(selected),levels:new Map(levels)});
 const emit=()=>{for(const fn of listeners)fn();};
 const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
 const clock=()=>context.currentTime;
 const clear=()=>{if(timer!==null){cancel(timer);timer=null;}};
 function slide(param,amount,seconds){
  const t=clock();
  if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(t);
  else {const old=param.value;param.cancelScheduledValues(t);param.setValueAtTime(old,t);}
  param.linearRampToValueAtTime(amount,t+seconds);
 }
 function drop(id,vo,delay=.22){
  voices.delete(id);
  slide(vo.gain.gain,0,delay);
  vo.source.stop(clock()+delay+.01);
 }
 function halt(reason=''){
  version++;clear();deadline=0;playing=false;starting=false;error=reason;
  for(const [id,voice] of voices)drop(id,voice,.32);
  emit();
 }
 function attach(id){
  if(voices.has(id))return;
  let buffer=buffers.get(id);
  if(!buffer){
   const clip=renderNightTrack(id);buffer=context.createBuffer(1,clip.samples.length,clip.sampleRate);
   buffer.getChannelData(0).set(clip.samples);buffers.set(id,buffer);
  }
  const source=context.createBufferSource();source.loop=true;source.buffer=buffer;
  const gain=context.createGain(),pan=context.createStereoPanner?.();
  gain.gain.setValueAtTime(0,clock());source.connect(gain);
  if(pan){pan.pan.value=tracks.find(t=>t.id===id).pan;gain.connect(pan);pan.connect(master);}
  else gain.connect(master);
  source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect();};
  voices.set(id,{source,gain});
  source.start();
  slide(gain.gain,levels.get(id)/100*levelScale,.42);
 }
 function schedule(){
  clear();
  if(!playing)return;
  const t=clock(),left=(deadline-now())/1000;
  if(deadline&&left<=0){halt();return;}
  slide(master.gain,1,.25);
  if(!deadline)return;
  // Audio clock schedules the fade even if the page's ordinary timer is throttled.
  master.gain.setValueAtTime(1,t+Math.max(.25,left-fadeMs/1000));
  master.gain.linearRampToValueAtTime(0,t+Math.max(.26,left));
  timer=after(reconcile,Math.max(1,deadline-now()+10));
 }
 function reconcile(){
  if(!playing||!deadline)return;
  if(now()>=deadline){halt();return;}
  clear();timer=after(reconcile,Math.max(1,deadline-now()+10));
 }
 function restoreClock(){
  if(!playing||!deadline)return;
  if(now()>=deadline){halt();return;}
  // An audio context suspended by the OS may have lost time relative to the deadline.
  const t=clock(),left=(deadline-now())/1000;
  const ratio=Math.min(1,left/(fadeMs/1000));
  slide(master.gain,ratio,Math.min(left,.16));
  if(left>fadeMs/1000)master.gain.setValueAtTime(1,t+left-fadeMs/1000);
  master.gain.linearRampToValueAtTime(0,t+left);
  reconcile();
 }
 async function play(){
  if(playing||starting||!selected.size)return;
  const attempt=++version; starting=true;error='';emit();
  try{
   if(!context){
    context=makeContext();
    master=context.createGain();master.gain.setValueAtTime(1,clock());master.connect(context.destination);
    context.addEventListener?.('statechange',()=>{if(context.state==='running')restoreClock();});
   }
   await context.resume();
   if(attempt!==version)return;
   if(!selected.size){halt();return;}
   starting=false;playing=true;deadline=minutes?now()+minutes*60000:0;
   for(const id of selected)attach(id);
   schedule();emit();
  }catch{
   if(attempt===version)halt('Audio couldn’t start. Check your device volume or try again.');
  }
 }
 function toggle(id){
  if(!levels.has(id))return;
  if(selected.delete(id)){
   if(voices.has(id))drop(id,voices.get(id));
   if(!selected.size&&(playing||starting)){halt();return;}
  }else {
   selected.add(id);
   if(playing)attach(id);
  }
  emit();
 }
 function volume(id,value){
  if(!levels.has(id)||!Number.isFinite(value))return;
  levels.set(id,Math.max(0,Math.min(100,Math.round(value))));
  if(voices.has(id))slide(voices.get(id).gain.gain,levels.get(id)/100*levelScale,.12);
  emit();
 }
 function setTimer(value){
  if(!timers.includes(value))return;
  minutes=value;
  deadline=playing&&minutes?now()+minutes*60000:0;
  schedule();emit();
 }
 return {read,subscribe,play,stop:()=>halt(),toggle,volume,setTimer,restoreClock};
}
const mixer=createNightMixer();
export function getNightSoundStatus(){
 const {playing,active}=mixer.read();return {playing,active};
}
export const subscribeNightSounds=mixer.subscribe;
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)mixer.restoreClock();});
}
function showTime(ms){
 const n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
const icons={
 window:'M8 13c1.8-2.4 3.1-4.2 4-7 1 2.8 2.2 4.6 4 7a4 4 0 1 1-8 0Z M4 11l1-2m14 2 1-2',
 canopy:'M3 12c4.8-.1 7.5-2.4 9-7 1.5 4.6 4.2 6.9 9 7-2 2-4.6 2-7 1.2L12 21l-2-7.8c-2.4.8-5 .8-7-1.2Z',
 keys:'M5 8h14v11H5z M10 8v6m4-6v6m-4 2v3m4-3v3',
 pad:'M16.5 16.5a7 7 0 0 1-8.2-8.2 7 7 0 1 0 8.2 8.2Z M17 5v4m-2-2h4'
};
function icon(id){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','night-sounds-mark');
 for(const [k,v] of Object.entries({d:icons[id],fill:'none',stroke:'currentColor','stroke-width':'1.55','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
 svg.append(path);return svg;
}
export function mountNightSounds({node,add,button,primary}){
 const root=node('div',null,'loom-night-sounds');
 const live=node('p',null,'night-sounds-status');live.setAttribute('role','status');
 const countdown=node('span',null,'night-sounds-countdown');countdown.setAttribute('role','timer');countdown.setAttribute('aria-label','Time left on sleep timer');
 const layerGroup=node('div',null,'night-sounds-grid');
 const ui=tracks.map(track=>{
  const row=node('div',null,'night-sounds-layer');
  row.dataset.tone=track.tone;
  const toggle=button('',()=>mixer.toggle(track.id),'night-sounds-layer-toggle');
  const badge=node('span',null,'night-sounds-badge');badge.setAttribute('aria-hidden','true');
  toggle.setAttribute('aria-label',track.name);
  add(toggle,icon(track.id),add(node('span',null,'night-sounds-layer-copy'),node('strong',track.name),node('small',track.detail)),badge);
  const amount=Object.assign(node('input'),{type:'range',min:'0',max:'100',step:'1'});
  amount.setAttribute('aria-label',track.name+' volume');
  amount.addEventListener('input',()=>mixer.volume(track.id,Number(amount.value)));
  const percent=node('span',null,'night-sounds-percent');percent.setAttribute('aria-hidden','true');
  add(row,toggle,add(node('div',null,'night-sounds-level'),amount,percent));layerGroup.append(row);
  return {track,row,toggle,amount,badge,percent};
 });
 const timerControl=node('select');
 for(const m of timers)timerControl.append(Object.assign(node('option',m?m+' min':'Off'),{value:String(m)}));
 timerControl.addEventListener('change',()=>mixer.setTimer(Number(timerControl.value)));
 const timerLabel=add(node('label',null,'night-sounds-timer-label'),node('span','Sleep timer'),timerControl);
 const action=primary('Play mix',()=>{const state=mixer.read();state.playing||state.starting?mixer.stop():void mixer.play();});
 add(root,add(node('div',null,'night-sounds-intro'),node('p','A softer end to the day.','night-sounds-kicker'),node('p','Pick a sound, then layer in another and set each volume.','night-sounds-note')),layerGroup,
   add(node('div',null,'night-sounds-controls'),timerLabel,countdown,action),live);
 let unsubscribe=()=>{}, interval=0;
 const render=()=>{
  const state=mixer.read();
  for(const {track,row,toggle,amount,badge,percent} of ui){
   const on=state.selected.has(track.id),level=state.levels.get(track.id);
   row.dataset.selected=String(on);toggle.setAttribute('aria-pressed',String(on));
   badge.textContent=on?'✓':'+';
   if(Number(amount.value)!==level)amount.value=String(level);
   amount.disabled=!on;
   percent.textContent=level+'%';
  }
  timerControl.value=String(state.minutes);
  action.disabled=!state.active;
  action.textContent=state.playing?'Stop mix':state.starting?'Cancel':'Play mix';
  const message=state.error||(!state.active?'Choose a sound to start.':state.playing?'Playing '+state.active+(state.active===1?' layer':' layers'):state.starting?'Opening audio…':'Stays on as you move around Loom.');
  if(live.textContent!==message)live.textContent=message;
  countdown.hidden=!state.deadline;
  if(state.deadline)countdown.textContent=showTime(state.deadline-Date.now());
  if(state.deadline&&!interval)interval=setInterval(()=>{
   // Also handle the timer if an integration removes the DOM without disposing it.
   if(!root.isConnected){stop();return;}
   const {deadline}=mixer.read();if(deadline)countdown.textContent=showTime(deadline-Date.now());
  },1000);
  if(!state.deadline&&interval){clearInterval(interval);interval=0;}
 };
 function stop(){unsubscribe();clearInterval(interval);interval=0;}
 unsubscribe=mixer.subscribe(render);render();
 return {root,stop};
}
