// Animate the Home mascot from its garden to the dock, then let the cards move up.
export function connectSticker({stage,dock,bubble,onReduce}) {
 const lifetime=new AbortController(), signal=lifetime.signal;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const garden=stage.parentElement;
 const handset=matchMedia('(max-width:899px)');
 const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
 const ramp=(n,lo,hi)=>{const p=clamp((n-lo)/(hi-lo));return p*p*(3-2*p)};
 const px=n=>Math.round(n*10)/10+'px';
 let frame=0, prior=0, progress=0, pull=0, measured=null, measuredAgain=true, active=null, painted=null;
 garden.dataset.loomHandoff='';stage.dataset.loomHandoff='';dock.dataset.loomHandoff='';

 function measure(y) {
  const host=garden.getBoundingClientRect();
  // A hidden button has no bounds. Expose it only for this synchronous measurement.
  const hidden=dock.hidden;
  if(hidden)dock.hidden=false;
  const stageArt=stage.querySelector('canvas:not([hidden]),img:not([hidden])');
  const dockArt=dock.querySelector('img');
  // Measure the resting endpoint, not the temporary entry translation.
  const enter=dock.style.getPropertyValue('--loom-compact-enter');
  if(enter)dock.style.removeProperty('--loom-compact-enter');
  const target=dockArt.getBoundingClientRect();
  if(enter)dock.style.setProperty('--loom-compact-enter',enter);
  const stageSize=stageArt?.offsetWidth||Math.min(stage.offsetWidth,stage.offsetHeight)||1;
  const dockSize=dockArt?.offsetWidth||target.width||1;
  if(hidden)dock.hidden=true;
  const max=Math.max(document.documentElement.scrollHeight-innerHeight,0)+pull;
  const begin=Math.min(24,max*.18), end=Math.min(begin+96,max*.84);
  // Keep enough scroll range to complete the handoff even on a short feed.
  const reclaim=handset.matches?Math.max(0,Math.min(host.height-8,max-end-24)):0;
  measured={
   x:host.left+stage.offsetLeft+stage.offsetWidth/2,
   y:host.top+y+stage.offsetTop+stage.offsetHeight/2,
   dockX:target.left+target.width/2,dockY:target.top+target.height/2,
   scale:clamp(dockSize/stageSize,.13,.75), begin,end,reclaim
  };
  measuredAgain=false;painted=null;
 }

 function interactive(next){
  if(next===active)return;
  const here=next?dock:stage, other=next?stage:dock;
  const ownsFocus=document.activeElement===other;
  here.tabIndex=0; here.removeAttribute('aria-hidden');
  if(ownsFocus)here.focus({preventScroll:true});
  other.tabIndex=-1;other.setAttribute('aria-hidden','true');
  if(bubble){if(next&&document.activeElement===bubble)dock.focus({preventScroll:true});bubble.inert=next;}
  stage.dataset.docked=String(next);
  dock.dataset.visible=String(next);
  active=next;
 }

 function paint(p,y,still){
  // Keep the stationary endpoint out of the animation/compositing layer.
  const between=p>0&&p<1;
  const key=between?[p,y]:[p];
  if(painted&&painted.length===key.length&&painted.every((v,i)=>v===key[i]))return;
  const wasAtTop=painted?.[0]===0;
  const fade=ramp(p,.71,.96);
  // Keep the stage box stable for the motion, but pull following cards into
  // its former space once the art is almost entirely in the dock.
  const nextPull=Math.round(measured.reclaim*ramp(p,.85,1)*10)/10;
  if(nextPull!==pull){
   pull=nextPull;
   garden.style.setProperty('--loom-garden-pull',px(-pull));
  }
  if(between){
   const path=ramp(p,0,1), originY=measured.y-y;
   const x=(measured.dockX-measured.x)*path;
   const yOffset=(measured.dockY-originY)*path-14*Math.sin(Math.PI*path);
   const scale=1+(measured.scale-1)*path;
   stage.style.setProperty('--loom-stage-transform','translate3d('+px(x)+','+px(yOffset)+',0) scale('+scale.toFixed(4)+')');
  }else stage.style.removeProperty('--loom-stage-transform');

  stage.style.setProperty('--loom-stage-alpha',String(1-fade));
  if(bubble){
   const slide=ramp(p,.08,.82);
   bubble.style.setProperty('--loom-message-alpha',String(1-slide));
   bubble.style.setProperty('--loom-message-transform','translateY('+px(-18*slide)+') scale('+(1-.14*slide).toFixed(3)+')');
  }
  dock.style.setProperty('--loom-compact-enter',px(15*(1-fade)));
  dock.style.setProperty('--loom-dock-alpha',String(fade));
  if(fade>0&&dock.hidden)dock.hidden=false;
  // Switch focus and hit targets when the incoming version is more visible.
  const next=still?p===1:(active?p>.81:p>=.85);
  interactive(next);
  if(fade===0)dock.hidden=true;
  if(p===0&&!wasAtTop)stage.dispatchEvent(new Event('loom:mascot-update'));
  painted=key;
 }

 function update(now){
  frame=0;
  if(signal.aborted||!stage.isConnected)return;
  const y=Math.max(0,scrollY);
  if(measuredAgain)measure(y);
  const {begin,end}=measured, still=motion.matches||onReduce();
  const target=end>begin?clamp((y-begin)/(end-begin)):0;
  if(still)progress=target>=(active?.27:.40)?1:0;
  else if(!prior)progress=target;
  else{
   // A short, time-based follow-through softens touch flings and plays backwards on return.
   progress+=(target-progress)*(1-Math.exp(-clamp(now-prior,8,55)/47));
   if(Math.abs(target-progress)<.006)progress=target;
  }
  prior=now;
  paint(progress,y,still);
  if(!still&&progress!==target)queue();
 }

 function queue(){if(!frame)frame=requestAnimationFrame(update)}
 function remeasure(){measuredAgain=true;queue()}
 const observer=new ResizeObserver(remeasure);
 observer.observe(stage);
 const main=stage.closest('main');
 if(main)observer.observe(main);
 window.addEventListener('scroll',queue,{passive:true,signal});
 window.addEventListener('resize',remeasure,{passive:true,signal});
 window.visualViewport?.addEventListener('resize',remeasure,{passive:true,signal});
 motion.addEventListener('change',queue,{signal});
 update(performance.now());
 return ()=>{
  lifetime.abort();observer.disconnect();
  if(frame)cancelAnimationFrame(frame);
 };
}
