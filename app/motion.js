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
 for(const block of Array.from(main.children).slice(0,3)){if(block.classList.contains('loom-dock'))continue;animate(block,[{transform:'translate3d('+(direction*12)+'px,5px,0)',opacity:.55},{transform:'translate3d(0,0,0)',opacity:1}],225);}
}
export function choiceMotion(body){
 animate(body,[{opacity:.52,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],185);
}
