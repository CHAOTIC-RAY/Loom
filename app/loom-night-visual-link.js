import {createNightCueTracker} from './loom-night-cues.js';

// The drawer scrolls independently of playback, and native audio never
// depends on this display loop. No visual polling while offscreen.
export function bindNightScene(scene,{timelines,readTimeline}){
 const track=createNightCueTracker(timelines);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let state=null,visible=typeof IntersectionObserver!=='function',frame=0,previousTick=0;
 const lifetime=new AbortController(),{signal}=lifetime;
 function tick(now){
  frame=0;
  if(!enabled())return;
  if(now-previousTick>=42){
   previousTick=now;
   const timing=readTimeline();
   if(timing&&Number.isFinite(timing.receivedAt)&&Date.now()-timing.receivedAt<1250){
    const age=Math.min(700,Math.max(0,Date.now()-timing.sampledAt));
    const positions=Object.create(null);
    for(const [id,data] of Object.entries(timelines)){
     const phase=timing.positionsMs?.[id];
     if(Number.isFinite(phase)&&Number.isFinite(age))positions[id]=(phase+age)%(data.seconds*1000);
    }
    for(const cue of track({playing:true,positions,levels:state.levels},now)){
     if(scene.cue(cue))scene.root.dispatchEvent(new CustomEvent('loom:night-cue',{detail:cue}));
    }
   }else track({playing:false},now);
  }
  if(enabled())frame=requestAnimationFrame(tick);
 }
 function enabled(){return Boolean(state?.playing&&visible&&!document.hidden&&!motion.matches&&document.documentElement.dataset.reduced!=='true');}
 function sync(){
  const active=enabled();
  if(state)scene.update({...state,playing:active});
  if(active&&!frame){previousTick=0;frame=requestAnimationFrame(tick);}
  else if(!active&&frame){cancelAnimationFrame(frame);frame=0;track({playing:false},0);}
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  visible=Boolean(entries[0]?.isIntersecting);sync();
 },{threshold:.03}):null;
 observer?.observe(scene.root);
 document.addEventListener('visibilitychange',sync,{signal});
 motion.addEventListener('change',sync,{signal});
 return {
  update(next){state=next;sync();},
  destroy(){lifetime.abort();observer?.disconnect();if(frame)cancelAnimationFrame(frame);scene.destroy();},
 };
}
