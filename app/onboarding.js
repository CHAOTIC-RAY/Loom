import {emptyProfile,normalizeProfile,normalizeMemory} from './model.js';
import {floralIcon} from './floral-icons.js';

const steps=[
 {key:'goals',multi:true,question:'What would you like to focus on?',help:'Pick what matters to you.',aside:'Let’s start with what matters.',glyph:'today',options:[
  ['cycle','Periods and cycle','cycle'],['pills','Pill routines','pill'],['mood','Mood and energy','mood'],
  ['desire','Sexual desire','today'],['hormones','Learning about hormones','guides']
 ]},
 {key:'pillTracking',question:'Would you like to track a pill schedule?',help:'Use the schedule from your own pack.',aside:'Your pace, your routine.',glyph:'pill',options:[
  [true,'Show pill tracking','pill'],[false,'Not right now','today']
 ]},
 {key:'context',multi:true,question:'Would any of this make your guides more useful?',help:'This helps choose guides. It doesn’t diagnose or measure hormones.',aside:'Share only what feels right.',glyph:'guides',options:[
  ['pcos','I have a clinician’s diagnosis of PCOS','insights'],['hormonal-bc','I use hormonal contraception','pill'],
  ['clinician-care','I get care for another hormone-related condition','mood']
 ]},
 {key:'checkinStyle',question:'What feels right for your check-ins?',help:'Choose how Loom invites you to check in on Today.',aside:'A little room for yourself.',glyph:'journal',options:[
  ['brief','Keep it short','today'],['reflective','Make space to reflect','journal']
 ]},
 {key:'memoryTopics',multi:true,question:'What should Loom remember for you?',help:'Optional: add topics to Loom memory for future guide suggestions.',aside:'Good things to come back to.',glyph:'guides',options:[
  ['cycle','Cycle basics','cycle'],['pills','Pill routines','pill'],['mood','Mood and energy','mood'],
  ['desire','Sexual wellbeing','today'],['hormones','Hormone education','guides']
 ]}
];

/** The draft lives in this page only. Finishing is the only operation that saves answers. */
export function launchOnboarding({main,node,add,button,primary,profile,memory,onComplete,onExit,editing=false}){
 const draft={...normalizeProfile(profile),memoryTopics:[]};
 const redoing=editing&&draft.completed;
 const savedTopics=normalizeMemory(memory).topics;
 const scene=node('section',null,'loom-profile-setup');
 const guide=node('figure',null,'loom-profile-character');
 guide.setAttribute('aria-hidden','true');
 const content=node('div',null,'loom-profile-content');
 const header=node('header',null,'loom-profile-header');
 const exit=button('',()=>{if(!pending)onExit();},'quiet close');
 exit.setAttribute('aria-label',editing?'Cancel setup changes':'Exit setup');
 add(exit,floralIcon('close'));
 add(header,add(node('div'),node('p','YOUR PREFERENCES','eyebrow'),node('h1',redoing?'Make it yours':'Make Loom yours')),exit);
 const error=node('p','','error');
 error.setAttribute('role','alert');
 let index=0,pending=false;
 const isCurrent=()=>main.dataset.page==='Setup'&&main.contains(scene);
 function lockChoices(busy){
  for(const control of scene.querySelectorAll('button,input'))control.disabled=busy;
  exit.disabled=busy;
  scene.setAttribute('aria-busy',String(busy));
 }
 async function complete(nextProfile,topics=[],completed=true){
  if(pending||!isCurrent())return;
  pending=true;error.textContent='';lockChoices(true);
  try{
   if(await onComplete({...normalizeProfile(nextProfile),completed},[...topics])===true)return;
  }catch{/* Keep the current choices available for a retry. */}
  finally{
   pending=false;
   if(isCurrent())lockChoices(false);
  }
  if(isCurrent())error.textContent='Could not save your preferences. Please try again.';
 }
 function step(){
  const {key,multi,question,help,aside,glyph,options}=steps[index];
  const last=index===steps.length-1;
  scene.dataset.step=key;
  const mascot=Object.assign(node('img',null,'loom-profile-peony'),{src:'./assets/peony.webp',width:320,height:320,alt:''});
  const orbit=add(node('div',null,'loom-profile-orbit'),
   add(node('span',null,'loom-profile-petal main-petal'),floralIcon(glyph)),
   add(node('span',null,'loom-profile-petal side-petal'),floralIcon('today')),node('i',null,'loom-profile-spark'));
  guide.replaceChildren(orbit,mascot,node('figcaption',aside));
  const rail=node('div',null,'loom-profile-progress');
  rail.setAttribute('aria-hidden','true');
  for(let i=0;i<steps.length;i++){
   const part=node('i');
   part.dataset.progress=i<index?'done':i===index?'current':'next';
   rail.append(part);
  }
  const phase=node('p','Question '+(index+1)+' of '+steps.length+' · Optional','eyebrow');
  const heading=Object.assign(node('h2',question,'loom-profile-question'),{id:'loom-profile-question',tabIndex:-1});
  const hint=Object.assign(node('p',help,'muted'),{id:'loom-profile-hint'});
  const privacy=Object.assign(node('p','On this device only, unless you export a backup.','loom-profile-privacy muted'),{id:'loom-profile-privacy'});
  const rows=node('fieldset',null,'loom-profile-choices');
  rows.setAttribute('aria-labelledby',heading.id);
  rows.setAttribute('aria-describedby',hint.id+' '+privacy.id);
  rows.dataset.question=key;
  for(const [value,name,optionGlyph] of options){
   if(key==='memoryTopics'&&savedTopics.includes(value))continue;
   const input=Object.assign(node('input'),{
    type:multi?'checkbox':'radio',name:'loom-profile-'+key,value:String(value),
    checked:multi?draft[key].includes(value):draft[key]===value
   });
   input.addEventListener('change',()=>{
    if(multi)draft[key]=input.checked?[...draft[key],value]:draft[key].filter(x=>x!==value);
    else if(input.checked)draft[key]=value;
   });
   rows.append(add(node('label',null,'loom-profile-option'),
    add(node('span',null,'loom-profile-symbol'),floralIcon(optionGlyph)),node('span',name),input));
  }
  const advance=()=>{
   if(pending)return;
   if(last){void complete(draft,draft.memoryTopics);return;}
   index++;step();
  };
  const leaveBlank=()=>{draft[key]=multi?[]:null;advance()};
  const actions=add(node('div',null,'loom-profile-actions'),
   index>0&&button('Back',()=>{if(!pending){index--;step();}}),
   primary(last?(redoing?'Save changes':'Finish setup'):'Continue',advance)
  );
  const skips=add(node('div',null,'loom-profile-skips'),
   button(index===0?'Skip question':last?'Keep memory as is':'Prefer not to answer',leaveBlank,'quiet loom-profile-text'),
   !editing&&button('Skip setup',()=>void complete(emptyProfile(),[],false),'quiet loom-profile-text')
  );
  const memoryNote=last?node('p',savedTopics.length===options.length?
   'All these topics are already in Loom memory. You can change them in Settings.':
   'Adds topics only. Your saved name and notes stay unchanged.','muted loom-profile-memory-note'):null;
  error.textContent='';
  content.replaceChildren(rail,
   add(node('div',null,'loom-profile-prompt'),phase,heading,hint,privacy,rows.childElementCount&&rows,memoryNote),
   add(node('footer',null,'loom-profile-footer'),error,actions,skips));
  window.scrollTo(0,0);
  heading.focus({preventScroll:true});
 }
 main.append(header,add(scene,guide,content));
 step();
}
