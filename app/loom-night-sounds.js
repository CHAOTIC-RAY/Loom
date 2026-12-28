import {createNightPresets,normalizeNightMix,randomNightMix} from './loom-night-presets.js';
import {createNativeNightMixer} from './loom-native-night-mixer.js';
import {bindNightScene} from './loom-night-visual-link.js';
import {nightSceneTitle} from './loom-night-scene.js';
import {joinNightTail,nightThunderTimeline,shapeNightAmbience} from './loom-night-layers.js';
import {fetchNightRecording,nightRecordingUrl,nightSampleRate} from './loom-night-recordings.js';

export const nightSoundGroups=Object.freeze([
 {id:'rain',name:'Rain'},
 {id:'outside',name:'Nature & warmth'},
 {id:'steady',name:'Steady backgrounds'},
 {id:'music',name:'Sleep music'}
]);
export const nightSoundTracks=Object.freeze([
 {id:'window',name:'Window Rain',detail:'Light, steady rainfall',tone:'rain',level:65,pan:-.18},
 {id:'canopy',name:'Canopy Rain',detail:'Low, leafy patter',tone:'rain',level:50,pan:.18},
 {id:'thunder',name:'Distant Thunder',detail:'A soft first rumble, then quiet intervals',tone:'rain',level:44,pan:0},
 {id:'waves',name:'Distant Waves',detail:'Gentle surf that swells and recedes',tone:'outside',level:52,pan:-.08},
 {id:'wind',name:'Cabin Wind',detail:'A low breeze heard from indoors',tone:'outside',level:48,pan:.12},
 {id:'hearth',name:'Quiet Fireplace',detail:'Gentle wood crackles over warm embers',tone:'outside',level:45,pan:-.13},
 {id:'meadow',name:'Night Meadow',detail:'Faint crickets in still night air',tone:'outside',level:41,pan:.17},
 {id:'brown',name:'Brown Noise',detail:'A deep, even wash',tone:'steady',level:53,pan:0},
 {id:'pink',name:'Soft Pink Noise',detail:'A softer hiss for masking background noise',tone:'steady',level:42,pan:0},
 {id:'fan',name:'Soft Fan',detail:'A steady whir with soft air',tone:'steady',level:45,pan:.04},
 {id:'keys',name:'Moonlit Keys',detail:'Soft notes with a long decay',tone:'music',level:45,pan:-.12},
 {id:'pad',name:'Dusk Chords',detail:'Slow, warm ambient chords',tone:'music',level:40,pan:.12},
 {id:'bells',name:'Hushed Bells',detail:'Rounded, sparse notes that gently fade',tone:'music',level:38,pan:.06},
 {id:'strings',name:'Linen Strings',detail:'Slow bowed harmonies, no vocals',tone:'music',level:42,pan:-.09},
 {id:'guitar',name:'Afterglow Guitar',detail:'Soft nylon phrases, no percussion',tone:'music',level:44,pan:.09}
]);
const tracks=nightSoundTracks;
const sampleRate=nightSampleRate, fadeMs=6000, levelScale=.42*1.6, TAU=2*Math.PI;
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
  low+=(white-low)*(windowRain?.25:.15);
  shade+=(low-shade)*.04;
  if(rand()<(windowRain?.006:.003))drop+=(.17+rand()*.9)*(rand()>.45?1:-1);
  high+=(white-high)*.58;
  ring=.974*ring+.026*drop;
  drop*=windowRain?.964:.98;
  const swell=.86+.12*Math.sin(TAU*i/(length*.57))+.04*Math.cos(TAU*i/(length*.23));
  data[i]=(low*.27+shade*.44+ring*.15+high*drop*(windowRain?.16:.26))*swell;
 }
 return joinNightTail(data,length);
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
const padChords=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,60]];
const padChordStarts=[0,6,12,18];
const bellMelody=[[.28,52],[5.8,59],[11.7,62],[18.3,55],[23.1,64]];
const keyMelody=[[0,64],[2.9,67],[6.1,60],[9.8,64],[12.4,57],[15.2,60],[18.1,62],[21.2,67]];
const stringVoicings=[[50,57,62,66],[47,54,59,62],[43,55,59,62],[45,52,57,62],[50,57,62,66],[47,54,57,62],[43,55,59,64],[45,52,57,62]];
const guitarNotes=[[0,48],[1,55],[2,60],[3,64],[4,45],[5,52],[6,57],[7,60],[8,41],[9,53],[10,57],[11,60],[12,43],[13,50],[14,55],[15,62],[16,48],[17,55],[18,60],[19,64],[20,45],[21,52],[22,60],[23,64],[24,41],[25,53],[26,57],[27,64],[28,43],[29,50],[30,55],[31,62]];
const cueTimeline=(seconds,cues)=>Object.freeze({seconds,cues:Object.freeze(cues)});
export const nightSoundTimelines=Object.freeze({
 thunder:nightThunderTimeline,
 pad:cueTimeline(24,[...padChordStarts]),
 bells:cueTimeline(27,bellMelody.map(([start])=>start)),
 keys:cueTimeline(24,keyMelody.map(([start])=>start)),
 strings:cueTimeline(32,stringVoicings.map((_,i)=>i*4)),
 guitar:cueTimeline(32,guitarNotes.map(([beat])=>beat))
});

function musicBuffer(id){
 const data=new Float32Array(nightSoundTimelines[id].seconds*sampleRate);
 if(id==='strings'){
  const bow=shape(5.05,(t,d)=>Math.min(1,t/.86)**1.6*Math.min(1,(d-t)/1.75)**1.7);
  stringVoicings.forEach((chord,i)=>chord.forEach((n,j)=>
   addTone(data,n,i*4+j*.13,j===0?.054:.035,bow,[[1,1],[1.002,.19],[2,.26],[3,.13],[4,.035]])));
 }else if(id==='guitar'){
  const nylon=shape(2.8,(t,d)=>Math.min(1,t/.047)*Math.exp(-1.44*t)*Math.min(1,(d-t)/.37));
  guitarNotes.forEach(([beat,n],i)=>addTone(data,n,beat,i%4===0?.11:.099,nylon,[[1,1],[2,.38],[3,.12],[4,.041]]));
 }else if(id==='pad'){
  const swell=shape(8.1,(t,d)=>Math.sin(Math.PI*t/d)**1.45);
  padChords.forEach((chord,i)=>chord.forEach((n,j)=>addTone(data,n,padChordStarts[i]+j*.16,j===0?.074:.036,swell,[[1,1],[1.002,.21],[2,.13]])));
 }else if(id==='bells'){
  const hush=shape(6.8,(t,d)=>Math.min(1,t/.29)*Math.exp(-.64*t)*Math.min(1,(d-t)/1.7));
  bellMelody.forEach(([at,n],i)=>
   addTone(data,n,at,.153-(i%2)*.021,hush,[[1,1],[1.5,.15],[2.71,.13],[3.97,.036]]));
 }else{
  const pluck=(t,d)=>Math.min(1,t/.04)*Math.exp(-.82*t)*Math.min(1,(d-t)/.42);
  const main=shape(3.4,pluck),echo=shape(2.4,pluck);
  keyMelody.forEach(([at,n],i)=>{
   addTone(data,n,at,i%2===0?.13:.105,main,[[1,1],[2,.23],[3,.076]]);
   addTone(data,n,at+.48,.018,echo,[[1,1],[2,.14]]);
  });
 }
 return data;
}

export function renderNightTrack(id){
 const track=tracks.find(t=>t.id===id);
 if(!track)throw new RangeError('Unknown Night Sounds layer');
 const samples=id==='window'||id==='canopy'?rainBuffer(id):track.tone==='music'?musicBuffer(id):shapeNightAmbience(id,sampleRate);
 return {sampleRate,samples};
}

function makeNightPrepWorker(){
 return new Worker(new URL('./loom-night-prepare-worker.js',import.meta.url),{type:'module'});
}

export function createNightMixer({
 makeContext=()=>{const Context=globalThis.AudioContext||globalThis.webkitAudioContext;return new Context();},
 loadRecording=typeof document==='undefined'?null:fetchNightRecording,
 makeWorker=typeof document!=='undefined'&&typeof Worker==='function'?makeNightPrepWorker:null,
 now=()=>Date.now(),after=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id)
}={}){
 const selected=new Set(['window','pad']),levels=new Map(tracks.map(x=>[x.id,x.level]));
 const buffers=new Map(),preparing=new Map(),warmed=new Set(),jobs=new Map(),voices=new Map(),listeners=new Set();
 let worker=null,workerFailed=false,warming=false;
 let context,master,timer=null,deadline=0,minutes=0,playing=false,paused=false,starting=false,version=0,revision=0,error='',mixStarted=0;
 const read=()=>({playing,paused,starting,error,deadline,minutes,active:selected.size,selected:new Set(selected),levels:new Map(levels)});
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
  if(paused){
   vo.source.stop();vo.source.disconnect();vo.gain.disconnect();vo.pan?.disconnect();return;
  }
  slide(vo.gain.gain,0,delay);
  vo.source.stop(clock()+delay+.01);
 }
 function halt(reason=''){
  version++;clear();deadline=0;playing=false;starting=false;error=reason;
  for(const [id,voice] of voices)drop(id,voice,.32);
  paused=false;emit();
 }
 // Bound the mix using the clips' actual amplitudes, not the slider count.
 // The master protection curve catches any overlap during rapid changes.
 function rebalance(seconds,ids=[...voices.keys()]){
  const potential=ids.reduce((sum,id)=>sum+(levels.get(id)||0)/100*levelScale*buffers.get(id).peak,0);
  const headroom=Math.min(1,.72/Math.max(.72,potential));
  for(const id of ids)slide(voices.get(id).gain.gain,(levels.get(id)||0)/100*levelScale*headroom,seconds);
 }
 function remember(id,samples){
  const buffer=context.createBuffer(1,samples.length,sampleRate);
  buffer.getChannelData(0).set(samples);
  let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
  const audio={buffer,peak,loopMs:samples.length/sampleRate*1000};
  buffers.set(id,audio);return audio;
 }
 function failWorker(){
  workerFailed=true;worker?.terminate();worker=null;
  for(const job of jobs.values())job.reject();
  jobs.clear();
 }
 function workerSamples(id){
  if(!makeWorker||workerFailed)return null;
  try{
   if(!worker){
    worker=makeWorker();
    worker.onmessage=({data})=>{
     const job=jobs.get(data.id);
     if(!job)return;
     jobs.delete(data.id);
     if(data.samples instanceof Float32Array)job.resolve(data.samples);
     else job.reject();
    };
    worker.onerror=failWorker;
   }
   return new Promise((resolve,reject)=>{
    jobs.set(id,{resolve,reject});
    try{worker.postMessage(id);}catch{failWorker();}
   });
  }catch{failWorker();return null;}
 }
 function requestSamples(id){
  if(buffers.has(id))return;
  if(preparing.has(id))return preparing.get(id);
  const url=loadRecording&&nightRecordingUrl(id);
  const pending=url?Promise.resolve().then(()=>loadRecording(url)).catch(()=>workerSamples(id)||renderNightTrack(id).samples):workerSamples(id);
  if(!pending)return;
  const ready=pending.catch(()=>renderNightTrack(id).samples).then(samples=>{warmed.add(id);return samples;});
  preparing.set(id,ready);return ready;
 }
 function warm(){
  // Begin the two recorded downloads together. Queue just one generated
  // layer at a time, so a requested sound can jump in ahead of the warm-up.
  const order=['window','canopy','pad','waves','keys','hearth','strings','fan','guitar','wind','bells','meadow','brown','pink','thunder'];
  for(const id of order.slice(0,2))requestSamples(id);
  if(!makeWorker||workerFailed||warming)return;
  warming=true;
  void (async()=>{
   for(const id of order.slice(2)){
    if(workerFailed)break;
    await requestSamples(id);
   }
  })().finally(()=>{warming=false;});
 }
 function prepare(id){
  if(buffers.has(id))return;
  const pending=requestSamples(id);
  if(!pending){remember(id,renderNightTrack(id).samples);return;}
  return pending.then(samples=>{
   if(!buffers.has(id))remember(id,samples);
   preparing.delete(id);
  });
 }
 const ready=id=>buffers.has(id)||warmed.has(id);
 function setSources(){
  for(const [id,voice] of voices)if(!selected.has(id))drop(id,voice,.14);
  for(const id of selected)attach(id);
  rebalance(.14);
 }
 function refreshSources(){
  const turn=++revision;
  if(!playing)return;
  function fail(){
   if(turn!==revision||!playing)return;
   // Keep the current mix if a replacement cannot be decoded.
   selected.clear();for(const id of voices.keys())selected.add(id);
   error='Couldn’t open that mix. Try again.';
   if(!selected.size)halt(error);else emit();
  }
  try{
   const pending=[...selected].map(prepare).filter(Boolean);
   if(!pending.length){setSources();return;}
   void Promise.all(pending).then(()=>{
    if(turn===revision&&playing)setSources();
   }).catch(fail);
  }catch{fail();}
 }
 function attach(id){
  if(voices.has(id))return;
  const audio=buffers.get(id)||remember(id,renderNightTrack(id).samples);
  const source=context.createBufferSource();source.loop=true;source.buffer=audio.buffer;
  const gain=context.createGain(),pan=context.createStereoPanner?.();
  gain.gain.setValueAtTime(0,clock());source.connect(gain);
  if(pan){pan.pan.value=tracks.find(t=>t.id===id).pan;gain.connect(pan);pan.connect(master);}
  else gain.connect(master);
  source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect();};
  const started=clock();
  voices.set(id,{source,gain,pan,started,loopMs:audio.loopMs});
  source.start(started);

 }
 function schedule(){
  clear();
  if(paused){
   if(deadline)timer=after(()=>{if(paused&&deadline&&deadline<=now())halt();else if(paused)schedule();},Math.max(1,deadline-now()+10));
   return;
  }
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
  const attempt=++version, wasPaused=paused; starting=true;error='';emit();
  try{
   if(!context){
    context=makeContext();
    master=context.createGain();master.gain.setValueAtTime(1,clock());
    if(context.createWaveShaper){
     const guard=context.createWaveShaper();
     // Linear through ordinary peaks, smoothly compresses rare overlapping transients.
     guard.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1, magnitude=Math.abs(x);
      return Math.sign(x)*(magnitude<=.72?magnitude:.72+.22*(1-Math.exp(-(magnitude-.72)/.22)));
     });
     master.connect(guard);guard.connect(context.destination);
    }else master.connect(context.destination);
    context.addEventListener?.('statechange',()=>{if(context.state==='running')restoreClock();});
   }
   await context.resume();
   while(attempt===version){
    const pending=[...selected].map(prepare).filter(Boolean);
    if(!pending.length)break;
    await Promise.all(pending);
   }
   if(attempt!==version)return;
   if(!selected.size){halt();return;}
   if(wasPaused&&deadline&&deadline<=now()){halt();return;}
   starting=false;paused=false;playing=true;
   if(!wasPaused){mixStarted=clock();deadline=minutes?now()+minutes*60000:0;}
   setSources();
   schedule();emit();
  }catch{
   if(attempt===version)halt('Audio couldn’t start. Check your device volume or try again.');
  }
 }
 function pause(){
  if(!playing||!context?.suspend)return false;
  const turn=++version;playing=false;paused=true;schedule();emit();
  void context.suspend().catch(()=>{if(turn===version&&paused)halt("Couldn't pause audio. Try again.");});
  return true;
 }
 function changeMix(){
  error='';
  if(!selected.size&&(playing||paused||starting)){halt();return;}
  refreshSources();emit();
 }
 function toggle(id){
  if(!levels.has(id))return;
  if(!selected.delete(id))selected.add(id);
  changeMix();
 }
 function applyMix(config){
  const mix=normalizeNightMix(config,tracks);
  if(!mix)return false;
  selected.clear();for(const id of mix.selected)selected.add(id);
  for(const {id} of tracks)levels.set(id,mix.levels[id]);
  changeMix();return true;
 }
 function volume(id,value){
  if(!levels.has(id)||!Number.isFinite(value))return;
  levels.set(id,Math.max(0,Math.min(100,Math.round(value))));
  if(voices.has(id))rebalance(.15);
  emit();
 }
 function setTimer(value){
  if(!timers.includes(value))return;
  minutes=value;
  deadline=(playing||paused)&&minutes?now()+minutes*60000:0;
  schedule();emit();
 }
 function timeline(){
  if(!playing||!context||context.state&&context.state!=='running')return null;
  // Map the running audio clock to the device output timeline where Web Audio
  // offers it; otherwise subtract the context's known presentation latency.
  const measured=now(),stamp=context.getOutputTimestamp?.();
  const heard=stamp?.contextTime>0?stamp.contextTime+Math.max(0,performance.now()-stamp.performanceTime)/1000:
   Math.max(0,clock()-(context.outputLatency||context.baseLatency||0));
  const positionsMs={};
  for(const [id,voice] of voices)if((levels.get(id)||0)>0&&heard>=voice.started&&voice.loopMs>0)
   positionsMs[id]=((heard-voice.started)*1000)%voice.loopMs;
  return {positionMs:Math.max(0,(heard-mixStarted)*1000),positionsMs,sampledAt:measured,receivedAt:measured};
 }
 return {read,subscribe,play,pause,stop:()=>halt(),toggle,volume,applyMix,warm,ready,setTimer,restoreClock,timeline};
}
const nativeNight=globalThis.window?.LoomAndroid;
const hasNativeNight=nativeNight&&['startNightSounds','updateNightSounds','pauseNightSounds','stopNightSounds','nightSoundsState'].every(name=>typeof nativeNight[name]==='function');
const mixer=hasNativeNight?createNativeNightMixer(nativeNight,tracks):createNightMixer();
export function getNightSoundStatus(){
 const {playing,paused=false,active,deadline,meter}=mixer.read();return {playing,paused,active,deadline,...(meter===undefined?{}:{meter})};
}
export const pauseNightSoundMix=()=>mixer.pause?.();
export const stopNightSoundMix=()=>mixer.stop();
export const getNightSoundTimeline=()=>mixer.timeline();
export const subscribeNightSounds=mixer.subscribe;
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)mixer.restoreClock();});
}
function showTime(ms){
 const n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
const icons={
 down:'M5 9l7 7 7-7',close:'M6 6l12 12M6 18L18 6',mix:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4zM13 14v6h4v-6z',
 save:'M6 3h12v18l-6-4-6 4z',moon:'M19 15A9 9 0 0 1 9 4a9 9 0 1 0 10 11Z',play:'M7 5l12 7-12 7z',pause:'M9 6v12M15 6v12',
 pink:'M3 12c2 0 2-4 4-4s2 8 4 8 2-8 4-8 2 4 6 4M5 20h14',
 strings:'M8 4l9 13m-8-6v5a3 3 0 1 0 3 3V7m7-3 2 3',
 guitar:'M17 4l3 3-7 7c1 2 0 4-2 6a5 5 0 0 1-7-7c2-2 4-3 6-2l7-7Z M9 16h.01',
 shuffle:'M3 6h3c4 0 5 12 10 12h5m-3-3 3 3-3 3M3 18h3c4 0 5-12 10-12h5m-3-3 3 3-3 3',
 timer:'M12 7v5l3 2M9 2h6m3 3 2 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
 thunder:'M6 14a4 4 0 0 1-.2-8 6 6 0 0 1 10.4 1.1A3.5 3.5 0 0 1 18 14m-7.4 1-2.1 3h3.2L10 21m5.2-6-1 1.7h2.4L15 19',
 window:'M8 13c1.8-2.4 3.1-4.2 4-7 1 2.8 2.2 4.6 4 7a4 4 0 1 1-8 0Z M4 11l1-2m14 2 1-2',
 canopy:'M3 12c4.8-.1 7.5-2.4 9-7 1.5 4.6 4.2 6.9 9 7-2 2-4.6 2-7 1.2L12 21l-2-7.8c-2.4.8-5 .8-7-1.2Z',
 keys:'M5 8h14v11H5z M10 8v6m4-6v6m-4 2v3m4-3v3',
 pad:'M16.5 16.5a7 7 0 0 1-8.2-8.2 7 7 0 1 0 8.2 8.2Z M17 5v4m-2-2h4',
 waves:'M2 9c3-3 5 3 8 0s5-3 8 0c1.5 1 2.8 1 4 0m-20 7c3-3 5 3 8 0s5-3 8 0c1.5 1 2.8 1 4 0',
 wind:'M3 9h11a2.8 2.8 0 1 0-2.8-2.8M5 14h13a2 2 0 1 1-2 2M3 19h7',
 hearth:'M13 3c1 5 5 7.5 5 12a6 6 0 1 1-12 0c0-2.5 1.1-4.5 2.4-5.8.1 2.2.6 3.1 1.6 3.8 2.6-3 2.4-6.2 3-10Z',
 meadow:'M4 19c4-6 6-10 9-14M7 15c.4-3-1-6-2.7-7.2M10 13c2-3 5-4 8-4m-2 8 3-4m-1 6 3-2',
 brown:'M3 12h4l2-4 4 8 2-4h6M3 19h18',
 fan:'M12 12c4-7 8-5 7-2-.6 1.8-3.4 3.3-7 2Zm0 0c-5 6-9 4-7 1 .8-1.8 3.5-2.7 7-1Zm0 0c-5-6-1-10 1-7 1.3 1.6.8 4.1-1 7Zm0 0c5 6 1 10-1 7-1.3-1.6-.8-4.1 1-7Z',
 bells:'M5 15h14c-2-2-2-3.5-2-6a5 5 0 0 0-10 0c0 2.5 0 4-2 6Zm5 3a2 2 0 0 0 4 0M12 4V2'
};
function icon(id){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','night-sounds-mark');
 for(const [k,v] of Object.entries({d:icons[id],fill:'none',stroke:'currentColor','stroke-width':'1.55','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
 svg.append(path);return svg;
}
export function mountNightSounds({node,add,button,scene,goBack,to,role='owner',privateMode=false}){
 const root=node('div',null,'loom-night-sounds quiet-listening');
 const artwork=scene&&add(node('div',null,'quiet-artwork'),scene.root);
 const sceneLink=scene&&bindNightScene(scene,{timelines:nightSoundTimelines,readTimeline:getNightSoundTimeline});
 const live=node('p',null,'night-sounds-status');live.setAttribute('role','status');
 const layerGroup=node('div',null,'night-sounds-catalog');
 const grids=new Map(nightSoundGroups.map(group=>{
  const grid=node('div',null,'night-sounds-grid');
  const section=add(node('section',null,'night-sounds-section'),node('h3',group.name),grid);section.dataset.soundGroup=group.id;
  layerGroup.append(section);return [group.id,grid];
 }));
 const ui=tracks.map(track=>{
  const row=node('div',null,'night-sounds-layer');
  row.dataset.sound=track.id;
  row.dataset.tone=track.tone;
  const toggle=button('',()=>{sceneLink?.choose(track.id);mixer.toggle(track.id);},'night-sounds-layer-toggle');
  const badge=node('span',null,'night-sounds-badge');badge.setAttribute('aria-hidden','true');
  toggle.setAttribute('aria-label',track.name);
  add(toggle,add(node('span',null,'night-sounds-layer-copy'),node('strong',track.name),node('small',track.detail)),badge);
  const amount=Object.assign(node('input'),{type:'range',min:'0',max:'100',step:'1'});
  amount.setAttribute('aria-label',track.name+' volume');
  amount.addEventListener('input',()=>mixer.volume(track.id,Number(amount.value)));
  const percent=node('span',null,'night-sounds-percent');percent.setAttribute('aria-hidden','true');
  add(row,toggle,add(node('div',null,'night-sounds-level'),amount,percent));grids.get(track.tone).append(row);
  return {track,row,toggle,amount,badge,percent};
 });
 function togglePlay(){
  const current=mixer.read();
  if(!current.active){openSheet('mixer');return;}
  if(current.starting)mixer.stop();
  else if(current.playing)mixer.pause?.();
  else void mixer.play();
 }
 const action=button('',togglePlay,'loom-night-primary quiet-filled');
 const endMix=button('Stop',()=>mixer.stop(),'quiet night-sounds-end');
 endMix.setAttribute('aria-label','Stop mix');
 const presetStore=createNightPresets(tracks,privateMode?{getItem:()=>null,setItem(){}}:undefined,role);
 const lifetime=new AbortController();
 const notice=node('span',null,'night-sounds-announcement');
 notice.setAttribute('role','status');
 function apply(config){
  sceneLink?.chooseMix(config.selected);
  return mixer.applyMix(config);
 }
 const randomize=button('',()=>{
  const mix=randomNightMix(tracks,mixer.read().selected,Math.random,mixer.ready);
  if(!mix||!apply(mix))return;
  notice.textContent='Random mix: '+mix.selected.map(id=>tracks.find(t=>t.id===id).name).join(', ')+'.';
 },'quiet-round night-sounds-shuffle');
 randomize.setAttribute('aria-label','Randomize mix');
 randomize.title='Randomize mix';
 add(randomize,icon('shuffle'));
 const panel=node('section',null,'night-sounds-presets-panel');
 panel.id='night-sounds-presets-panel';panel.hidden=true;
 panel.setAttribute('aria-label','Mix presets');
 const introLine=node('p',privateMode?'Temporary mixes clear when you leave Quiet Sounds.':'Tap a mix to play it. Star a favorite to keep it first.','night-presets-caption');
 const presetMessage=node('p',null,'night-sounds-preset-message');
 presetMessage.setAttribute('role','status');
 const presetList=node('ul',null,'night-sounds-preset-list');
 const presetName=Object.assign(node('input'),{type:'text',placeholder:'Name this mix',maxLength:36,required:true});
 presetName.setAttribute('aria-label','Preset name');
 const form=add(node('form',null,'night-sounds-preset-form'),presetName,
  Object.assign(node('button','Save','primary'),{type:'submit'}));
 const presets=button('Saved',()=>openSheet('saved'),'night-sounds-presets');
 presets.prepend(icon('save'));
 presets.setAttribute('aria-controls',panel.id);
 presets.setAttribute('aria-expanded','false');
 function confirmChange(entry,updating,source){
  const verb=updating?'Update':'Delete';
  const message=updating?'Replace “'+entry.name+'” with your current layers and levels?':'Delete “'+entry.name+'” from this device?';
  const cancel=button('Cancel',()=>{confirmBox.hidden=true;source.focus()},'quiet');
  const confirm=button(verb,()=>{
   const error=updating?presetStore.save(entry.name,mixer.read(),{replace:true}):
    presetStore.remove(entry.name)?'':'Couldn’t delete this mix.';
   confirmBox.hidden=true;
   if(error){presetMessage.textContent=error;source.focus();return;}
   refreshPresets();
   close.focus({preventScroll:true});
   presetMessage.textContent=(updating?'Updated ':'Deleted ')+entry.name+'.';
  },updating?'primary':'danger');
  confirm.setAttribute('aria-label','Confirm '+verb.toLowerCase()+' '+entry.name);
  presetMessage.textContent='';
  confirmBox.replaceChildren(node('p',message),add(node('div'),cancel,confirm));
  confirmBox.hidden=false;
  cancel.focus();
 }
 const confirmBox=node('div',null,'night-presets-confirm');
 confirmBox.setAttribute('role','alert');
 confirmBox.hidden=true;
 function refreshPresets(focusName){
  confirmBox.hidden=true;
  presetList.replaceChildren();
  const entries=presetStore.list();
  if(!entries.length)presetList.append(node('li','No saved mixes yet.','night-sounds-preset-empty'));
  for(const entry of entries){
   const load=button(entry.name,()=>{
    if(apply(entry)){closePanel(true);if(!mixer.read().playing&&!mixer.read().starting)void mixer.play();notice.textContent='Loaded '+entry.name+'.';}
   },'quiet night-sounds-preset-load');
   load.setAttribute('aria-label','Load '+entry.name);
   const layers=entry.selected.map(id=>tracks.find(t=>t.id===id)?.name).filter(Boolean);
   load.append(node('small',layers.join(' · ')));
   const pin=button(entry.favorite?'★':'☆',()=>{
    if(!presetStore.favorite(entry.name,!entry.favorite)){presetMessage.textContent='Couldn’t change favorites.';return;}
    refreshPresets(entry.name);
    presetMessage.textContent=entry.favorite?'Removed from favorites.':'Added to favorites.';
   },'quiet night-preset-favorite');
   pin.setAttribute('aria-label','Favorite '+entry.name);
   pin.setAttribute('aria-pressed',String(entry.favorite));
   const update=button('Update',()=>confirmChange(entry,true,update),'quiet night-sounds-preset-update');
   update.setAttribute('aria-label','Update '+entry.name);
   const remove=button('Delete',()=>confirmChange(entry,false,remove),'quiet night-sounds-preset-delete');
   remove.setAttribute('aria-label','Delete '+entry.name);
   presetList.append(add(node('li'),load,pin,update,remove));
   if(focusName===entry.name)pin.focus();
  }
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const name=presetName.value.trim();
  const error=presetStore.save(name,mixer.read());
  if(!error){
   presetName.value='';
   if(dialog.dataset.view==='save')openSheet('saved');else refreshPresets();
  }
  presetMessage.textContent=error||'Saved '+name+(privateMode?' for this session.':'.');
 },{signal:lifetime.signal});
 add(panel,introLine,form,presetMessage,presetList,confirmBox);
 const dialog=node('dialog',null,'quiet-sheet');
 dialog.setAttribute('aria-labelledby','quiet-sheet-heading');
 const title=node('h2');title.id='quiet-sheet-heading';
 const close=button('',()=>dismissOverlay(),'quiet-round');
 const save=button('Save mix',()=>openSheet('save'),'quiet-tint');save.prepend(icon('save'));
 const top=add(node('header',null,'quiet-sheet-top'),title,save,close);
 const mixCount=node('span');
 const mixPlay=button('',togglePlay,'quiet-filled');
 const mixDone=button('Done',()=>closePanel(true),'quiet-tint');
 const dock=add(node('div',null,'quiet-sheet-bottom'),mixCount,mixPlay,mixDone);
 const timerOptions=node('div',null,'quiet-timer-options');
 const timerButtons=timers.slice(1).map(minutes=>{
  const choice=button(minutes+' min',()=>selectTimer(minutes));timerOptions.append(choice);
  return {minutes,choice};
 });
 const startTimer=button('',()=>{
  mixer.setTimer(chosenTime);closePanel(true);
  if(!mixer.read().playing&&!mixer.read().starting)void mixer.play();
 },'quiet-filled');
 const clearTimer=button('Cancel timer',()=>{mixer.setTimer(0);closePanel(true)});
 const timerPanel=add(node('section',null,'quiet-timer'),node('p','Choose how long to listen. Your mix fades out at the end.'),timerOptions,startTimer,clearTimer);
 let chosenTime=30;
 function selectTimer(time){
  chosenTime=time;
  for(const {choice,minutes} of timerButtons)choice.setAttribute('aria-pressed',String(time===minutes));
  startTimer.textContent='Start '+time+' min timer';
 }
 const tray=add(node('div',null,'quiet-tray'),layerGroup,timerPanel,panel);
 const mixerError=node('p',null,'quiet-mixer-error');mixerError.setAttribute('role','status');
 add(dialog,top,tray,mixerError,dock);
 const mixLabel=node('span');
 const mixButton=button('',()=>openSheet('mixer'),'quiet-mixer-open');
 add(mixButton,icon('mix'),mixLabel);
 const timerLabel=node('span','Timer');
 const timerButton=button('',()=>openSheet('timer'),'quiet-timer-open');
 add(timerButton,icon('timer'),timerLabel);
 const tools=add(node('footer',null,'quiet-actions'),mixButton,timerButton,presets);
 const back=button('',goBack,'quiet-round loom-night-page-back');
 back.setAttribute('aria-label','Back to '+to);back.append(icon('down'));
 const heading=node('h1','Quiet Sounds');heading.id='loom-night-page-title';
 const header=add(node('header',null,'quiet-top'),back,heading);
 const kicker=node('span',null,'quiet-kicker'),place=node('h2'),description=node('p');
 const dim=button('',()=>{
  const state=mixer.read();
  if(!state.active){openSheet('mixer');return;}
  if(!state.playing&&!state.starting)void mixer.play();
  if(mixer.read().playing||mixer.read().starting)setDimmed(true);
 },'quiet-round');
 dim.append(icon('moon'));dim.setAttribute('aria-label','Sleep mode');
 const time=node('strong'),timeLabel=node('span');
 const sleep=button('',()=>setDimmed(false),'quiet-sleep');
 add(sleep,icon('moon'),time,timeLabel,node('small','Tap to wake'));sleep.hidden=true;
 const player=add(node('div',null,'quiet-player'),kicker,place,description,
  add(node('div',null,'quiet-transport'),randomize,action,dim),endMix,live);
 root.setAttribute('aria-labelledby',heading.id);
 add(root,artwork,header,player,tools,sleep,dialog,notice);
 let returnFocus,interval=0,disposed=false,mixerScroll=0;
 function openSheet(kind){
  if(!mixer.read().active&&(kind==='timer'||kind==='save'))kind='mixer';
  if(!dialog.open)returnFocus=document.activeElement;
  if(kind==='save')mixerScroll=tray.scrollTop;
  const revisiting=kind==='mixer'&&dialog.open&&dialog.dataset.view==='save';
  close.setAttribute('aria-label',kind==='save'?'Back to mixer':'Close');
  close.replaceChildren(icon(kind==='save'?'down':'close'));
  title.textContent={mixer:'Mixer',timer:'Sleep timer',save:'Save this mix',saved:'Saved mixes'}[kind];
  dialog.dataset.view=kind;
  save.hidden=layerGroup.hidden=dock.hidden=kind!=='mixer';
  timerPanel.hidden=kind!=='timer';
  panel.hidden=kind!=='saved'&&kind!=='save';
  presetList.hidden=introLine.hidden=kind==='save';
  presetMessage.textContent='';
  if(!panel.hidden)refreshPresets();
  if(kind==='timer')selectTimer(mixer.read().minutes||30);
  presets.setAttribute('aria-expanded',String(!panel.hidden));
  if(!dialog.open)dialog.showModal();
  tray.scrollTop=revisiting?mixerScroll:0;
  (kind==='save'?presetName:revisiting?save:close).focus({preventScroll:true});
 }
 function closePanel(restore=false){
  if(dialog.open)dialog.close();
  presets.setAttribute('aria-expanded','false');
  if(restore)returnFocus?.focus?.({preventScroll:true});
 }
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismissOverlay()});
 dialog.addEventListener('click',event=>{
  if(event.target===dialog&&event.clientY<dialog.getBoundingClientRect().top)closePanel(true);
 });
 function setDimmed(value){
  sleep.hidden=!value;player.inert=header.inert=tools.inert=value;
  sceneLink?.setDimmed(value);renderTimer(mixer.read());
  (value?sleep:dim).focus({preventScroll:true});
 }
 function dismissOverlay(){
  if(dialog.open&&dialog.dataset.view==='save'){openSheet('mixer');return true;}
  if(dialog.open){closePanel(true);return true;}
  if(!sleep.hidden){setDimmed(false);return true;}
  return false;
 }
 const previousBack=window.loomBack;
 const handleBack=()=>dismissOverlay()||previousBack?.();
 window.loomBack=handleBack;
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!sleep.hidden){event.preventDefault();setDimmed(false)}
 },{signal:lifetime.signal});
 const showScene=()=>{
  const id=scene?.root.dataset.scene;
  root.dataset.scene=id||'cabin';place.textContent=nightSceneTitle(id);
 };
 const observer=new MutationObserver(showScene);
 if(scene)observer.observe(scene.root,{attributes:true,attributeFilter:['data-scene']});
 function renderTimer({minutes,deadline}){
  const remaining=deadline?showTime(deadline-Date.now()):'';
  timerLabel.textContent=remaining||(minutes?minutes+' min':'Timer');
  clearTimer.hidden=!minutes;
  if(!sleep.hidden){
   time.textContent=remaining||new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
   timeLabel.textContent=remaining?'Until playback ends':'Sleep mode';
  }
  if((deadline||!sleep.hidden)&&!interval)interval=setInterval(()=>{
   if(!root.isConnected){stop();return;}
   renderTimer(mixer.read());
  },1000);
  if(!deadline&&sleep.hidden&&interval){clearInterval(interval);interval=0;}
 }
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
  const verb=state.starting?'Cancel':state.playing?'Pause':state.paused?'Resume':'Play';
  const symbol=state.starting?'close':state.playing?'pause':'play';
  action.replaceChildren(icon(symbol));
  action.setAttribute('aria-label',verb+' Night Sounds');
  mixPlay.replaceChildren(icon(symbol),verb);
  save.disabled=mixPlay.disabled=!state.active;
  mixLabel.textContent='Mixer · '+state.active;
  mixCount.textContent=state.active+' active';
  kicker.textContent=state.starting?'Opening audio':state.playing?'Now playing':state.paused?'Paused':'Ready to play';
  const names=tracks.filter(track=>state.selected.has(track.id)).map(track=>track.name);
  description.textContent=names.slice(0,2).join(' · ')+(names.length>2?' +'+(names.length-2):'')||'Open Mixer to choose sounds';
  if(!sleep.hidden&&!state.playing&&!state.starting)setDimmed(false);
  endMix.hidden=!(state.playing||state.paused||state.starting);
  sceneLink?.update(state);
  const audible=[...state.selected].filter(id=>state.levels.get(id)>0).length;
  const message=state.error||(state.paused&&!state.starting?"Mix paused.":!state.active?'Choose a sound to start.':state.playing?(audible?'Playing '+audible+(audible===1?' layer':' layers'):'All selected sounds are muted. Turn up a slider to listen.'):state.starting?'Opening audio…':hasNativeNight?'Keep listening while your phone is locked.':'Stays on as you move around Loom.');
  if(live.textContent!==message)live.textContent=message;
  mixerError.textContent=state.error||(state.active&&!audible?'Turn up a slider to listen.':'');
  live.classList.toggle('quiet-alert',Boolean(state.error||state.active&&!audible));
  renderTimer(state);
 };
 function stop(){
  if(disposed)return;
  disposed=true;
  try{window.LoomAndroid?.setNightPlayerVisible?.(false)}catch{}
  if(window.loomBack===handleBack)window.loomBack=previousBack;
  closePanel();observer.disconnect();lifetime.abort();unsubscribe();clearInterval(interval);sceneLink?.destroy();
 }
 const unsubscribe=mixer.subscribe(render);
 render();showScene();mixer.warm?.();
 try{window.LoomAndroid?.setNightPlayerVisible?.(true)}catch{}
 return {root,stop,action};
}
