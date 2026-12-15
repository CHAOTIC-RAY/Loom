import {normalizeNightMix} from './loom-night-presets.js';

// Keep the web interface the same, but hand playback and the sleep timer to Android.
export function createNativeNightMixer(bridge,tracks,{
 now=()=>Date.now(),repeat=(fn,ms)=>setInterval(fn,ms),cancel=timer=>clearInterval(timer)
}={}){
 const selected=new Set(['window','pad']),levels=new Map(tracks.map(t=>[t.id,t.level])),listeners=new Set();
 const timers=[0,15,30,45,60,90];
 let playing=false,starting=false,paused=false,minutes=0,deadline=0,meter=0,error='',poll=null,initial=true,timeline=null;
 const read=()=>({playing,starting,paused,error,deadline,meter,minutes,active:selected.size,selected:new Set(selected),levels:new Map(levels)});
 const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)};
 const emit=()=>{for(const fn of listeners)fn()};
 const nativeReady=()=>playing||starting||paused;
 function payload(){
  return JSON.stringify({
   selected:[...selected],levels:Object.fromEntries(levels),minutes
  });
 }
 function sync(announce=true){
  let state;
  try{state=JSON.parse(bridge.nightSoundsState());}catch{return;}
  if(!state||typeof state.playing!=='boolean'||typeof state.starting!=='boolean')return;
  const nextPaused=state.paused===true;
  let changed=playing!==state.playing||starting!==state.starting||paused!==nextPaused;
  playing=state.playing;starting=state.starting;paused=nextPaused;
  if(error!==(state.error||'')){error=state.error||'';changed=true;}
  const level=playing&&Number.isFinite(state.meter)?Math.max(0,Math.min(1,state.meter)):0;
  if(Math.abs(meter-level)>=.025||!playing&&meter!==0){meter=level;changed=true;}
  if(playing&&Number.isFinite(state.positionMs)&&state.positionMs>=0&&state.layersMs&&Number.isFinite(state.sampleAgeMs)){
   const positionsMs={};
   for(const {id} of tracks)if(Number.isFinite(state.layersMs[id])&&state.layersMs[id]>=0)positionsMs[id]=state.layersMs[id];
   timeline={positionMs:state.positionMs,positionsMs,sampledAt:now()-Math.max(0,state.sampleAgeMs),receivedAt:now()};
  }else timeline=null;
  const next=Number.isFinite(state.remainingMs)&&state.remainingMs>0&&nativeReady()?now()+state.remainingMs:0;
  if(Boolean(deadline)!==Boolean(next)||Math.abs(deadline-next)>1200){deadline=next;changed=true;}
  if((nativeReady()||initial)&&Array.isArray(state.selected)&&state.selected.length<=tracks.length
   &&state.selected.every(id=>levels.has(id))&&state.levels&&tracks.every(({id})=>Number.isInteger(state.levels[id])&&state.levels[id]>=0&&state.levels[id]<=100)){
   tracks.forEach(({id})=>{
    const on=state.selected.includes(id),level=state.levels[id];
    if(on!==selected.has(id)){on?selected.add(id):selected.delete(id);changed=true;}
    if(levels.get(id)!==level){levels.set(id,level);changed=true;}
   });
   if(timers.includes(state.minutes)&&minutes!==state.minutes){minutes=state.minutes;changed=true;}
  }
  initial=false;
  if(nativeReady()&&poll===null)poll=repeat(sync,520);
  if(!nativeReady()&&poll!==null){cancel(poll);poll=null;}
  if(announce&&changed)emit();
 }
 function dispatch(resetTimer=false){
  error='';
  if(nativeReady()){
   try{bridge.updateNightSounds(payload(),resetTimer);}catch{}
   sync(false);
  }
  emit();
 }
 function play(){
  if(playing||starting||!selected.size)return;
  error='';
  let accepted=false;
  try{accepted=bridge.startNightSounds(payload())===true;}catch{}
  sync(false);
  if(!accepted&&!nativeReady()&&!error)error='Couldn’t start audio. Try again from Night Sounds.';
  emit();
 }
 function pause(){
  try{bridge.pauseNightSounds();}catch{}
  sync(false);emit();
 }
 function stop(){
  try{bridge.stopNightSounds();}catch{}
  sync(false);emit();
 }
 function toggle(id){
  if(!levels.has(id))return;
  if(!selected.delete(id))selected.add(id);
  dispatch();
 }
 function volume(id,level){
  if(!levels.has(id)||!Number.isFinite(level))return;
  levels.set(id,Math.max(0,Math.min(100,Math.round(level))));
  dispatch();
 }
 function applyMix(config){
  const mix=normalizeNightMix(config,tracks);
  if(!mix)return false;
  selected.clear();
  for(const id of mix.selected)selected.add(id);
  for(const {id} of tracks)levels.set(id,mix.levels[id]);
  dispatch();
  return true;
 }
 function setTimer(value){
  if(!timers.includes(value))return;
  minutes=value;dispatch(true);
 }
 sync(false);
 return {read,subscribe,play,pause,stop,toggle,volume,applyMix,setTimer,restoreClock:sync,timeline:()=>timeline};
}
