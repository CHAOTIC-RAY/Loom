export function readingSearchIcon(){
 const ns='http://www.w3.org/2000/svg';
 const icon=document.createElementNS(ns,'svg');
 icon.setAttribute('class','loom-reading-search-icon');
 icon.setAttribute('viewBox','0 0 24 24');
 icon.setAttribute('aria-hidden','true');
 const path=document.createElementNS(ns,'path');
 path.setAttribute('d','M15.5 15.5 20 20M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z');
 path.setAttribute('fill','none');
 path.setAttribute('stroke','currentColor');
 path.setAttribute('stroke-width','1.8');
 path.setAttribute('stroke-linecap','round');
 icon.append(path);
 return icon;
}

// The pill and companion live in one dock so their spacing, safe areas, and
// keyboard behavior stay in sync. Search text is never passed to the assistant.
export function mountReadingDock({mount,observeRoot=mount,left,node,button,openAsk,getAvatar,askId,askLabel='Ask Pia',searchInput}){
 const dock=node('div',null,'loom-reading-dock');
 const mascot=button('',event=>openAsk(event.currentTarget),'loom-reading-dock-mascot');
 if(askId)mascot.id=askId;
 mascot.setAttribute('aria-label',askLabel);

 mascot.append(Object.assign(node('img'),{src:getAvatar(),alt:'',width:46,height:46}),
  node('span',askLabel,'guide-library-sr'));
 if(left)dock.append(left);else dock.dataset.single='';
 dock.append(mascot);
 if(searchInput&&mount.classList.contains('guides-library')){
  mount.querySelector('.guide-library-head').after(dock);
  mascot.querySelector('span').className='guide-ask-caption';
 }else mount.append(dock);
 if(!searchInput||!window.visualViewport)return dock;

 const viewport=window.visualViewport;
 const lifetime=new AbortController(), {signal}=lifetime;
 let pending=0, keyboardInset=0;
 function position(){
  pending=0;
  if(!dock.isConnected){stop();return}
  const visibleBottom=viewport.height+viewport.offsetTop;
  const hidden=Math.max(0,Math.round(window.innerHeight-visibleBottom));
  // Android resize modes which already shrink the layout viewport yield zero
  // here. Overlay keyboards need extra room below the final search result.
  // Keep the inset briefly while the closed keyboard is still animating.
  if(viewport.scale<1.08 && hidden>=70 &&
      (document.activeElement===searchInput||keyboardInset>0)) keyboardInset=hidden;
  else keyboardInset=0;
  mount.style.setProperty('--loom-reading-keyboard',keyboardInset+'px');
  dock.toggleAttribute('data-keyboard',keyboardInset>0);
 }
 function update(){if(!pending)pending=requestAnimationFrame(position)}
 function stop(){if(pending)cancelAnimationFrame(pending);lifetime.abort();watch.disconnect()}
 const watch=new MutationObserver(()=>{if(!dock.isConnected)stop()});
 watch.observe(observeRoot,{childList:true});
 for(const event of ['resize','scroll'])viewport.addEventListener(event,update,{passive:true,signal});
 searchInput.addEventListener('focus',update,{signal});
 searchInput.addEventListener('blur',update,{signal});
 update();
 return dock;
}
