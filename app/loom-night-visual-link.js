import {createNightCueTracker} from './loom-night-cues.js';
import {firstNightScene,nextNightWallpaper,nightSceneIds,pickNightScene} from './loom-night-scene.js';

// Playback-clock scheduling: pauses and stale native positions cannot advance the shuffle.
// Music waits briefly for the next note/chord after the dwell period; pure ambience can move
// on its own. A bag visits every other scene before revisiting the opening scene.
export function createNightSceneShuffle({random=Math.random,min=42000,spread=20000,grace=4000}={}){
 let scene=null,bag=[],deadline=null,previous=null;
 const dwell=()=>min+Math.floor(random()*spread);
 function reset(initial){
  scene=initial;bag=[];deadline=previous=null;
  return scene;
 }
 function step(position,{music=false,cue=false}={}){
  if(!scene||!Number.isFinite(position)||position<0)return null;
  if(deadline===null||previous!==null&&position<previous-1000)deadline=position+dwell();
  previous=position;
  if(position<deadline||music&&!cue&&position<deadline+grace)return null;
  if(!bag.length){
   bag=nightSceneIds.filter(id=>id!==scene);
   for(let i=bag.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];
   }
  }
  scene=bag.shift();deadline=position+dwell();return scene;
 }
 return {reset,step};
}

// The drawer scrolls independently of playback, and native audio never
// depends on this display loop. No visual polling while offscreen.
export function bindNightScene(scene,{timelines,readTimeline}){
 const track=createNightCueTracker(timelines),shuffle=createNightSceneShuffle();
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let state=null,visible=typeof IntersectionObserver!=='function',frame=0,previousTick=0;
 let running=false,dominant=null,sceneOverride=null,manual=null;
 const chosen=[];
 const lifetime=new AbortController(),{signal}=lifetime;
 const audible=id=>state?.selected?.has(id)&&state.levels.get(id)>0;
 const draw=(onCue=false)=>{
  if(!state)return;
  const requested=manual||sceneOverride||(chosen.some(audible)?firstNightScene(state,chosen):null);
  scene.update({...state,playing:enabled(),sceneOverride:state.paused&&!manual?(scene.root.dataset.scene||requested):requested,onCue});
 };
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
    const cues=track({playing:true,positions,levels:state.levels},now);
    const music=['pad','keys','bells','strings','guitar'].some(id=>audible(id)&&Number.isFinite(positions[id]));
    const next=shuffle.step(timing.positionMs+age,{music,cue:cues.some(cue=>cue.kind==='beat'||cue.kind==='chord')});
    if(next){manual=null;sceneOverride=next;draw(true);}
    for(const cue of cues){
     if(scene.cue(cue))scene.root.dispatchEvent(new CustomEvent('loom:night-cue',{detail:cue}));
    }
   }else track({playing:false},now);
  }
  if(enabled())frame=requestAnimationFrame(tick);
 }
 function enabled(){return Boolean(state?.playing&&[...state.selected].some(audible)&&visible&&!document.hidden&&!motion.matches&&document.documentElement.dataset.reduced!=='true');}
 function sync(){
  const active=enabled();draw();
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
  nextWallpaper(){
   manual=nextNightWallpaper(manual||scene.root.dataset.scene);
   shuffle.reset(manual);draw(true);
  },
  chooseMix(ids){
   if(state?.playing||state?.starting||state?.paused)return;
   chosen.splice(0,chosen.length,...ids);
  },
  choose(id){
   if(state?.playing||state?.starting||state?.paused)return;
   const index=chosen.indexOf(id);
   if(index>=0)chosen.splice(index,1);
   if(!state?.selected?.has(id))chosen.push(id);
  },
  update(next){
   state=next;
   if(next.playing||next.paused){
    const best=pickNightScene(next,dominant);
    if(!running){
     running=true;dominant=best;
     sceneOverride=shuffle.reset(manual||firstNightScene(next,chosen));
    }else if(best!==dominant&&next.playing){
     dominant=best;manual=null;sceneOverride=shuffle.reset(best);
    }
   }else if(!next.starting){
    if(running)chosen.length=0;
    running=false;dominant=sceneOverride=null;
   }
   sync();
  },
  destroy(){lifetime.abort();observer?.disconnect();if(frame)cancelAnimationFrame(frame);scene.destroy();},
 };
}
