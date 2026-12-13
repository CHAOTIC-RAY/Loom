import {floralIcon} from './floral-icons.js';
import {getNightSoundStatus,subscribeNightSounds} from './loom-night-sounds.js';

export function mountTools({node,add,button,openMeditation,openNight,openGames,openDailyGames,openNutrition,openDates,openMemories,openStore,openSettings,openPetals,openPets,openHome,partner=false}){
 const root=node('div',null,'loom-tools');
 const header=add(node('header',null,'loom-tools-intro'),node('p',partner?'WITH EMBER':'YOUR LOOM','eyebrow'),node('h1','Tools'),node('p',partner?'Tools for you, plus the plans and moments you share.':'A few quiet ways to take care of yourself.','muted'));
 const grid=node('div',null,'loom-tools-grid');
 const cards=[
  ['meditate','tool-meditate','Meditation','Follow a blooming flower at a gentle pace.','1, 3 or 5 min',openMeditation],
  ['night','night','Night Sounds','Layer rain and gentle music. Set a timer and drift off.','Sound mixer',openNight],
  ['daily','tool-daily-games','Daily Games','A rotating challenge. Compare with your partner.','1 game today',openDailyGames],
  ['play','tool-games','Quiet Games','Color, mix paint, or solve a garden puzzle.','8 games',openGames],
  ['nutrition','nutrition','Calorie tracker','Log food, scan packages and review your nutrition.','Optional food log',openNutrition],
  ...(openDates?[['dates','dates','Partner dates','Plan dates and save milestones together.','Shared date tracker',openDates]]:[]),
  ...(openMemories?[['memories','tool-memories','Memories','Swap little photo moments with your partner.','Partner photos',openMemories]]:[]),
  ...(openHome?[['home','tool-home','Home','Decorate a cottage and garden for Pia, Ember, and your pets.','House & garden',openHome]]:[]),
  ...(openPets?[['pets','tool-pets','Streak Pets','Check in together and raise little companions.','Shared streak',openPets]]:[]),
  ['store','tool-rewards','Store','Unlock cosmetics and coloring pages with your Petals Streak.','Petal rewards',openStore],
  ...(openPetals?[['petals','today','Petals Streak','Take a moment to check in.','Personal streak',openPetals]]:[]),
  ['settings','tool-preferences','Settings','Appearance, tracking, privacy, and more.','Preferences',openSettings],
 ];
 let nightLabel;
 for(const [id,icon,name,description,detail,action] of cards){
  if(typeof action!=='function')continue;
  const item=button('',e=>{e.currentTarget.focus({preventScroll:true});action()},'loom-tool-card loom-tool-'+id);
  item.dataset.tool=id;
  item.setAttribute('aria-label',name);
  const tag=node('span',detail,'loom-tool-detail');
  if(id==='night')nightLabel=tag;
  const art=add(node('span',null,'loom-tool-art'),floralIcon(icon));art.setAttribute('aria-hidden','true');
  const follow=add(node('span',null,'loom-tool-arrow'),floralIcon('next'));follow.setAttribute('aria-hidden','true');
  add(item,art,add(node('span',null,'loom-tool-copy'),tag,node('strong',name),node('span',description,'loom-tool-description')),follow);
  grid.append(item);
 }
 function updateSound(){
  const {playing}=getNightSoundStatus();
  if(nightLabel)nightLabel.textContent=playing?'Mix playing':'Sound mixer';
  root.dataset.soundPlaying=String(playing);
 }
 updateSound();
 const stop=subscribeNightSounds(updateSound);
 add(root,header,grid);
 return {root,stop};
}
