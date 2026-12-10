import {floralIcon} from './floral-icons.js';
import {getNightSoundStatus,stopNightSoundMix,subscribeNightSounds} from './loom-night-sounds.js';

export function mountNightNowPlaying({node,add,button,open}){
 const root=node('section',null,'loom-night-now');
 root.setAttribute('aria-label','Night Sounds now playing');
 const sub=node('small',null,'loom-night-now-sub');
 const art=add(node('span',null,'loom-night-now-icon'),floralIcon('night'));
 art.setAttribute('aria-hidden','true');
 const entry=add(button('',open,'quiet loom-night-now-open'),art,add(node('span'),node('strong','Night Sounds'),sub));
 entry.setAttribute('aria-label','Open Night Sounds');
 const stop=button('Stop',()=>stopNightSoundMix(),'quiet loom-night-now-stop');
 stop.setAttribute('aria-label','Stop Night Sounds');
 root.append(entry,stop);
 function refresh(){
  const {playing,active}=getNightSoundStatus();
  const focused=root.contains(document.activeElement);
  root.hidden=!playing;
  if(playing)sub.textContent=active+' '+(active===1?'sound':'sounds')+' playing';
  if(!playing&&focused){
   const heading=root.nextElementSibling?.querySelector('h2');
   if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
 }
 const dispose=subscribeNightSounds(refresh);
 refresh();return {root,dispose};
}
