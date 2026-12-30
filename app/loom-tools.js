import {floralIcon} from './floral-icons.js';
import {getNightSoundStatus,subscribeNightSounds} from './loom-night-sounds.js';
import {pendingMeditation} from './loom-meditation.js';

import {nextNightWallpaper} from './loom-night-scene.js';
let lastCover;
export function mountTools({node,add,button,openMeditation,openNight,openGames,openWater,openNutrition,
 openDates,openMemories,openBook,openWishlist,openShopping,openSettings,openPetals,openHome,partner=false,privateMode=false}){
 const root=node('div',null,'loom-tools');
 const header=add(node('header',null,'loom-tools-intro'),
  add(node('div'),node('p',partner?'WITH EMBER':'WITH PIA','eyebrow'),node('h1','Tools')));
 const grid=node('div',null,'loom-tools-grid');
 const role=partner?'partner':'owner';
 let nightLabel,meditationLabel;
 function card(id,icon,name,description,action){
  if(typeof action!=='function')return null;

  const item=button('',e=>{e.currentTarget.focus({preventScroll:true});action()},'loom-tool-card loom-tool-'+id);
  item.dataset.tool=id;
  item.setAttribute('aria-label',name);
  const art=add(node('span',null,'loom-tool-art'),floralIcon(icon));
  art.setAttribute('aria-hidden','true');
  const follow=add(node('span',null,'loom-tool-arrow'),floralIcon('next'));
  follow.setAttribute('aria-hidden','true');
  const copy=add(node('span',null,'loom-tool-copy'),node('strong',name));
  if(description){
   const caption=node('span',description,'loom-tool-description');
   if(id==='meditate')meditationLabel=caption;
   copy.append(caption);
   if(id==='night'){
    lastCover=nextNightWallpaper(lastCover);
    item.style.setProperty('--night-cover','url("./assets/night-scene/'+lastCover+'-wide.webp")');
    nightLabel=caption;
    caption.id='loom-tool-mix-state';
    item.setAttribute('aria-describedby',caption.id);
   }
  }
  return add(item,art,copy,follow);
 }
 function group(id,title,...options){
  const items=options.filter(Boolean);
  if(!items.length)return;
  const section=node('section',null,'loom-tool-group loom-tool-group-'+id);
  const label=Object.assign(node('h2',title),{id:'tool-group-'+id});
  section.setAttribute('aria-labelledby',label.id);
  grid.append(add(section,label,add(node('div',null,'loom-tool-options'),...items)));
 }
 const settings=card('settings','tool-preferences','Settings',null,openSettings);
 if(settings)header.append(settings);
 group('together','Together',
  card('book','journal','Shared notebook','Write a page together or leave a photo.',openBook&&(()=>openBook('shared'))),
  card('shopping','basket','Shopping list',null,openShopping),
  card('wishlist','bookmark','Wishlist',null,openWishlist),
  card('dates','dates','Partner dates',null,openDates),
  card('memories','tool-memories','Memories',null,openMemories));
 group('pause','Take a break',
  card('night','night','Night Sounds','Mix sounds',openNight),
  card('play','tool-games','Quiet Games','Daily challenge & more',openGames),
  card('meditate','tool-meditate','Meditation','Follow a flower for 1, 3 or 5 minutes.',openMeditation));
 group('care','Daily care',
  card('water','flow','Water intake','Log a drink or set reminders.',openWater),
  card('nutrition','symptoms','Calorie tracker','Review food and daily totals.',openNutrition));
 group('garden','Your garden',
  card('home','tool-home','Home & Pets','Visit your cottage, garden and pets.',openHome),
  card('petals','today','Petals Streak','See your recent check-ins.',openPetals));
 function updateSound(){
  const {playing,paused}=getNightSoundStatus();
  if(nightLabel)nightLabel.textContent=playing?'Mix playing':paused?'Mix paused':'Mix sounds';
  root.dataset.soundPlaying=String(playing);
 }
 const updateMeditation=()=>{
  if(!meditationLabel||privateMode)return;
  const prior=pendingMeditation(role);
  meditationLabel.textContent=prior?'Resume your '+prior.minutes+' minute session.':'Follow a flower for 1, 3 or 5 minutes.';
 };

 updateSound();updateMeditation();
 const stopSound=subscribeNightSounds(updateSound);
 globalThis.addEventListener?.('loom:meditation-stop',updateMeditation);
 const stop=()=>{stopSound();globalThis.removeEventListener?.('loom:meditation-stop',updateMeditation)};
 add(root,header,grid);
 return {root,stop};
}
