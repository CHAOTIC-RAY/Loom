const preference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')??{matches:false};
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
 for(const work of view.animations)work?.cancel();
}

export function viewMotion(main,direction,mark=null){
 cancelViewMotion(main);
 if(!motionAllowed())return;
 // Only animate the first few small surfaces. Fixed navigation remains stationary.
 const targets=[
  'h1,.bloom-week-panel,.bloom-summary,.ember-home-calendar,.ember-today-hero,.loom-pair-mood',
  '.loom-tool-group-together,.loom-tool-group-pause,.journal-scope,.journal-home-title,.guide-collections',
  '.preferences-find,.settings-jumps,.quiet-transport,.quiet-actions,.book-time-tabs,.scenery-feature',
  '.loom-reading-search-pill,.insight-calendar'
 ];
 const surfaces=Array.from(main.querySelectorAll(targets.join(','))).slice(0,4);
 const offset=direction<0?-18:18;
 const animations=surfaces.map((el,i)=>animate(el,[
  {opacity:.28,transform:'translate3d('+offset+'px,8px,0)'},
  {opacity:1,transform:'translate3d(0,0,0)'}
 ],210+i*32));
 if(mark)animations.push(animate(mark,[{transform:'scale(.78)'},{transform:'scale(1.1)',offset:.6},{transform:'scale(1)'}],235));
 if(!animations.length)return;
 const reduced=()=>{if(!motionAllowed())cancelViewMotion(main)};
 preference.addEventListener?.('change',reduced);
 const view={animations,release(){
  preference.removeEventListener?.('change',reduced);
 }};
 views.set(main,view);
 Promise.allSettled(animations.filter(Boolean).map(work=>work.finished)).then(()=>{
  if(views.get(main)!==view)return;
  views.delete(main);
  view.release();
 });
}
export function choiceMotion(body){
 animate(body,[{opacity:.52,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],185);
}
