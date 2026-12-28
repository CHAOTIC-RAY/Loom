/** Keep the native input, selection, IME, undo stack and save handlers intact. */
export function decorateTypewriter(input){
 if(!input.parentNode || input.closest('.loom-paper'))return;
 const el=cls=>Object.assign(document.createElement('span'),{className:cls});
 const paper=el('loom-paper'),ruler=el('paper-ruler'),mark=el('paper-position'),surface=el('paper-surface'),mirror=el('paper-mirror'),ink=el('paper-ink');
 for(const part of [mirror,ruler,ink])part.setAttribute('aria-hidden','true');
 input.before(paper);ruler.append(mark);paper.append(ruler,surface);surface.append(input,mirror,ink);
 const system=matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>system.matches||document.documentElement.dataset.reduced==='true';
 let active;
 function locate(event){
  if(!input.clientWidth)return;
  const at=input.selectionEnd;
  const glyph=event?.inputType==='insertText'&&!event.isComposing&&event.data?.length===1&&input.value[at-1]===event.data?event.data:'';
  const end=el(''),start=el('');
  end.textContent='\u200b';start.textContent=glyph;
  mirror.style.width=input.clientWidth+'px';
  mirror.replaceChildren(input.value.slice(0,at-glyph.length),start,end,input.value.slice(at));
  mark.style.left=Math.min(input.clientWidth-5,Math.max(4,end.offsetLeft))+'px';
  if(glyph.trim()&&!reduced()&&ink.animate){
   active?.cancel();
   ink.textContent=glyph;
   ink.style.left=start.offsetLeft+'px';
   ink.style.top=(start.offsetTop-input.scrollTop-(parseFloat(getComputedStyle(ink).lineHeight)-start.offsetHeight)/2)+'px';
   active=ink.animate([{transform:'translateY(5px)',opacity:0},{transform:'translateY(0)',opacity:.7,offset:.5},{opacity:0}],{duration:125});
  }
  mirror.replaceChildren();
 }
 for(const name of ['input','click','focus','keyup','select'])input.addEventListener(name,locate);
 input.addEventListener('scroll',()=>active?.cancel());
 requestAnimationFrame(()=>locate());
}
