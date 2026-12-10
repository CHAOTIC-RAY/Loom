const preference=matchMedia('(prefers-reduced-motion: reduce)');
export const motionAllowed=()=>!preference.matches&&document.documentElement.dataset.reduced!=='true';
const active=new WeakMap();
const views=new WeakMap();
const settle='cubic-bezier(.22,.68,.26,1)';

export function animate(el,frames,ms=220,easing=settle){
 active.get(el)?.cancel();
 if(!el?.animate||!motionAllowed())return;
 const work=el.animate(frames,{duration:ms,easing});
 active.set(el,work);
 work.finished.then(clear,clear);
 function clear(){if(active.get(el)===work)active.delete(el)}
 return work;
}
export function openMotion(sheet,alreadyOpen){
 if(alreadyOpen){animate(sheet.firstElementChild,[{transform:'translateY(4px)'},{transform:'translateY(0)'}],145);return}
 animate(sheet,[{transform:'translateY(28px)'},{transform:'translateY(0)'}],225);
}

export function cancelViewMotion(main){
 const view=views.get(main);
 if(!view)return;
 // Delete first: canceled promises must never clean up a newer transition.
 views.delete(main);
 view.release();
 for(const work of view.animations)work.cancel();
}

export function viewMotion(main,direction,mark=null){
 cancelViewMotion(main);
 if(!motionAllowed())return;
 const heading=main.querySelector('h1');
 if(!heading)return; // Never move the whole feed as a fallback.
 const sign=direction<0?-1:1;
 const shift=(x,y)=>'translate3d('+(sign*x)+'px,'+y+'px,0)';
 const thread=document.createElement('i');
 thread.className='loom-page-weave';
 thread.setAttribute('aria-hidden','true');
 heading.classList.add('loom-page-weave-host');
 heading.append(thread);
 const animations=[
  animate(heading,[{transform:shift(6,3),opacity:.84},{transform:shift(1,0),opacity:1,offset:.63},{transform:shift(0,0),opacity:1}],245),
  animate(thread,[{transform:shift(-12,1),opacity:0},{transform:shift(0,0),opacity:.55,offset:.52},{transform:shift(14,-1),opacity:0}],290),
  animate(mark,[{transform:shift(1,2)},{transform:shift(0,0)}],230)
 ].filter(Boolean);
 const reduced=()=>{if(!motionAllowed())cancelViewMotion(main)};
 preference.addEventListener?.('change',reduced);
 const view={animations,release(){
  preference.removeEventListener?.('change',reduced);
  thread.remove();
  heading.classList.remove('loom-page-weave-host');
 }};
 views.set(main,view);
 Promise.allSettled(animations.map(work=>work.finished)).then(()=>{
  if(views.get(main)!==view)return;
  views.delete(main);
  view.release();
 });
}
export function choiceMotion(body){
 animate(body,[{opacity:.52,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],185);
}
