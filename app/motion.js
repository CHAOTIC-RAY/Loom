const preference=matchMedia('(prefers-reduced-motion: reduce)');
export const motionAllowed=()=>!preference.matches&&document.documentElement.dataset.reduced!=='true';
const active=new WeakMap();
export function animate(el,frames,ms=220){
 active.get(el)?.cancel(); if(!el.animate||!motionAllowed())return;
 const a=el.animate(frames,{duration:ms,easing:'cubic-bezier(.18,.67,.25,1)'});
 active.set(el,a);return a;
}
export function openMotion(sheet,alreadyOpen){
 if(alreadyOpen){animate(sheet.firstElementChild,[{transform:'translateY(4px)'},{transform:'translateY(0)'}],145);return}
 animate(sheet,[{transform:'translateY(28px)'},{transform:'translateY(0)'}],225);
}
export function viewMotion(main,direction){
 if(!motionAllowed())return;
 if(matchMedia('(max-width:899px)').matches){
  const lead=main.querySelector(':scope > .guides-library > .guide-library-head')||main.firstElementChild;
  if(lead){
   animate(lead,[{transform:'translate3d('+(direction*7)+'px,5px,0)',opacity:.72},{transform:'translate3d('+(-direction)+'px,-1px,0)',opacity:1,offset:.76},{transform:'translate3d(0,0,0)',opacity:1}],230);
   const old=lead.querySelector(':scope > .loom-page-weave');old?.remove();
   const thread=document.createElement('i');thread.className='loom-page-weave';thread.setAttribute('aria-hidden','true');
   lead.classList.add('loom-page-weave-host');lead.append(thread);
   const work=animate(thread,[{transform:'translate3d(-9px,0,0) scaleX(.58)',opacity:0},{transform:'translate3d(2px,0,0) scaleX(1.06)',opacity:.7,offset:.52},{transform:'translate3d(8px,0,0) scaleX(1)',opacity:0}],440);
   if(work)work.finished.catch(()=>{}).finally(()=>{thread.remove();if(!lead.querySelector(':scope > .loom-page-weave'))lead.classList.remove('loom-page-weave-host')});else{thread.remove();lead.classList.remove('loom-page-weave-host')}
  }
  return;
 }
 for(const block of Array.from(main.children).slice(0,3)){if(block.classList.contains('loom-dock'))continue;animate(block,[{transform:'translate3d('+(direction*12)+'px,5px,0)',opacity:.55},{transform:'translate3d(0,0,0)',opacity:1}],225);}
}
export function choiceMotion(body){
 animate(body,[{opacity:.52,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],185);
}
