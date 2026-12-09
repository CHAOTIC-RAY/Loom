// The Home sticker and dock share the same check-in action.
export function connectSticker({stage,dock,navigation,onReduce}) {
 const lifetime=new AbortController(), motion=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,docked=null,flight=null;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function move(from,to){
  flight?.cancel();
  if(motion.matches||onReduce()||!dock.animate||!from.width||!to.width)return;
  const dx=from.left+from.width/2-to.left-to.width/2, dy=from.top+from.height*.48-to.top-to.height/2;
  const scale=clamp(Math.min(from.width,from.height)*.61/to.width,1.4,3.3);
  flight=dock.animate([
   {transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+scale+')',opacity:.35},
   {transform:'translate3d(0,0,0) scale(1)',opacity:1}
  ],{duration:370,easing:'cubic-bezier(.22,.78,.24,1)'});
 }
 function update(){
  frame=0;if(!stage.isConnected)return;
  const y=Math.max(window.scrollY,0),max=Math.max(document.documentElement.scrollHeight-window.innerHeight,0);
  const enter=clamp(max*.30,15,52),leave=clamp(enter*.45,5,23),next=docked?y>leave:y>=enter;
  const nav=navigation.getBoundingClientRect();
  dock.style.setProperty('--dock-bottom',Math.max(74,window.innerHeight-nav.top+9)+'px');
  if(next===docked)return;
  const hadFocus=document.activeElement===stage||document.activeElement===dock;
  const from=next&&docked===false?stage.getBoundingClientRect():null;
  stage.dataset.docked=String(next);stage.parentElement.dataset.docked=String(next);stage.tabIndex=next?-1:0;
  if(next)stage.setAttribute('aria-hidden','true');else stage.removeAttribute('aria-hidden');
  dock.hidden=!next;dock.dataset.visible=String(next);
  if(next&&from)move(from,dock.getBoundingClientRect());else if(!next)flight?.cancel();
  if(hadFocus)(next?dock:stage).focus({preventScroll:true});
  docked=next;
 }
 function queue(){if(!frame)frame=requestAnimationFrame(update)}
 window.addEventListener('scroll',queue,{passive:true,signal:lifetime.signal});
 window.addEventListener('resize',queue,{passive:true,signal:lifetime.signal});
 window.visualViewport?.addEventListener('resize',queue,{passive:true,signal:lifetime.signal});
 update();
 return ()=>{lifetime.abort();if(frame)cancelAnimationFrame(frame);flight?.cancel()};
}
