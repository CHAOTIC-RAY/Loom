import {emptyProfile,normalizeProfile,normalizeMemory} from './model.js';
import {floralIcon} from './floral-icons.js';
import {renderSetupMaterials} from './loom-setup-materials.js';
import {renderSetupMemoryNote} from './loom-setup-memory-note.js';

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

// This is Loom's own expression for each topic in the conversation,
// selected only by the step. It never uses or guesses a person's mood.
const setupPortrait=Object.freeze({
 goals:{form:'peony',pose:'welcome',companion:'personal'},
 pillTracking:{form:'tulip',pose:'focused',companion:'dates'},
 context:{form:'poppy',pose:'gentle',companion:'notes'},
 checkinStyle:{form:'cosmos',pose:'reflective',companion:'mood'},
 memoryTopics:{form:'peony',pose:'celebrate',companion:'journal'},
});

/** The draft lives in this page only. Finishing is the only operation that saves answers. */
export function launchOnboarding({main,node,add,button,primary,sourceLink,profile,memory,onComplete,onExit,editing=false,casualReflectionConsent=false,casualReflectionSupported=true,casualReflectionDisclosure=null}){
 const draft={...normalizeProfile(profile),memoryTopics:[]};
 const redoing=editing&&draft.completed;
 const savedMemory=normalizeMemory(memory),savedTopics=savedMemory.topics;
 let firstNameDraft=savedMemory.name;
 const normalizedFirstName=()=>normalizeMemory({name:firstNameDraft}).name;
 const noteDraft={text:''};
 let reflectionOptIn=casualReflectionConsent===true;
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
  for(const control of scene.querySelectorAll('button,input,textarea'))control.disabled=busy;
  exit.disabled=busy;
  scene.setAttribute('aria-busy',String(busy));
 }
 async function complete(nextProfile,topics=[],completed=true,note=null){
  if(pending||!isCurrent())return;
  pending=true;error.textContent='';lockChoices(true);
  try{
   const options={};
   if(completed&&casualReflectionSupported)options.casualReflectionConsent=reflectionOptIn;
   if(completed&&normalizedFirstName()!==savedMemory.name)options.firstName=normalizedFirstName();
   if(await onComplete({...normalizeProfile(nextProfile),completed},[...topics],note,Object.keys(options).length?options:undefined)===true)return;
  }catch{/* Keep the current choices available for a retry. */}
  finally{
   pending=false;
   if(isCurrent())lockChoices(false);
  }
  if(isCurrent())error.textContent='Could not save your preferences. Please try again.';
 }
 function askFirstName(){
  const input=Object.assign(node('input'),{
   id:'loom-setup-first-name',name:'loom-setup-first-name',type:'text',autocomplete:'given-name',maxLength:28,
   value:firstNameDraft,required:true,placeholder:'First name',dir:'auto'
  });
  input.setAttribute('autocapitalize','words');
  input.setAttribute('aria-describedby','loom-setup-name-privacy loom-setup-name-error');
  const hint=Object.assign(node('p','First name only. It stays on this device unless you export a backup.','muted'),{id:'loom-setup-name-privacy'});
  const warning=Object.assign(node('p','','error'),{id:'loom-setup-name-error'});warning.setAttribute('role','alert');
  input.addEventListener('input',()=>{
   firstNameDraft=input.value;warning.textContent='';input.removeAttribute('aria-invalid');
  });
  const content=add(node('div',null,'loom-profile-name'),
   add(node('div'),Object.assign(node('label','What’s your first name?'),{htmlFor:input.id}),hint),input,warning);
  function validate(){
   // Read the control here, too: some browsers autofill without an input event.
   firstNameDraft=input.value;
   if(normalizedFirstName())return true;
   warning.textContent='Enter your first name to continue.';
   input.setAttribute('aria-invalid','true');input.focus();
   return false;
  }
  return {content,validate};
 }
 function reflectionChoice(){
  const checkbox=Object.assign(node('input'),{type:'checkbox',id:'loom-setup-cloud-reflection',checked:reflectionOptIn});
  const title=Object.assign(node('strong',casualReflectionDisclosure?'Allow AI follow-ups':'Use optional cloud reflection'),{id:'loom-setup-cloud-title'});
  const details=Object.assign(node('span',casualReflectionDisclosure||'Private access code required. The AI provider receives only a general topic, such as stress, not what you type, your journal or health logs. You can change this in Settings.','muted'),{id:'loom-setup-cloud-details'});
  checkbox.setAttribute('aria-labelledby',title.id);
  checkbox.setAttribute('aria-describedby',details.id);
  checkbox.addEventListener('change',()=>{if(!pending)reflectionOptIn=checkbox.checked});
  return add(node('label',null,'loom-profile-cloud-reflection'),checkbox,add(node('span'),title,details));
 }
 function step(){
  const {key,multi,question,help,aside,glyph,options}=steps[index];
  const last=index===steps.length-1;
  const nameQuestion=index===0?askFirstName():null;
  scene.dataset.step=key;
  const portrait=setupPortrait[key],portraitSrc='./assets/'+portrait.form+'.webp';
  guide.dataset.pose=portrait.pose;guide.dataset.form=portrait.form;
  const mascot=Object.assign(node('img',null,'loom-profile-peony'),{src:portraitSrc,width:320,height:320,alt:''});
  const orbit=add(node('div',null,'loom-profile-orbit'),
   add(node('span',null,'loom-profile-petal main-petal'),floralIcon(glyph)),
   add(node('span',null,'loom-profile-petal side-petal'),floralIcon(portrait.companion)),node('i',null,'loom-profile-spark'));
  const celebration=portrait.pose==='celebrate'?add(node('span',null,'loom-profile-celebration'),node('i'),node('i'),node('i')):null;
  guide.replaceChildren(orbit,mascot,node('figcaption',aside));
  if(celebration)guide.append(celebration);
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
  const visibleOptions=options.filter(([value])=>key!=='memoryTopics'||!savedTopics.includes(value));
  for(const [value,name,optionGlyph] of visibleOptions){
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
   if(pending||nameQuestion&&!nameQuestion.validate())return;
   if(last){void complete(draft,draft.memoryTopics,true,noteDraft.text.trim());return;}
   index++;step();
  };
  const leaveBlank=()=>{if(pending||nameQuestion&&!nameQuestion.validate())return;draft[key]=multi?[]:null;advance()};
  const actions=add(node('div',null,'loom-profile-actions'),
   index>0&&button('Back',()=>{if(!pending){index--;step();}}),
   primary(last?(redoing?'Save changes':'Finish setup'):'Continue',advance)
  );
  const skips=add(node('div',null,'loom-profile-skips'),
   button(index===0?'Skip question':last?'Skip topics':'Prefer not to answer',leaveBlank,'quiet loom-profile-text'),
   !editing&&button('Skip setup',()=>void complete(emptyProfile(),[],false),'quiet loom-profile-text')
  );
  const memoryNote=last?node('p',savedTopics.length===options.length?
   'All these topics are already in Loom memory. You can change them in Settings.':
   'Select any topics you want to add. Previously saved topics stay unchanged.','muted loom-profile-memory-note'):null;
  error.textContent='';
  const questionFields=add(node('div',null,'loom-profile-fields'),heading,hint,privacy,rows.childElementCount&&rows,memoryNote);
  content.replaceChildren(rail,
   add(node('div',null,'loom-profile-prompt'),phase,nameQuestion?.content,questionFields,
    index===0&&renderSetupMemoryNote({node,add,previous:savedMemory.notes,state:noteDraft}),
    key==='context'&&renderSetupMaterials({node,add,button,sourceLink}),
    last&&casualReflectionSupported&&reflectionChoice()),
   add(node('footer',null,'loom-profile-footer'),error,actions,skips));
  window.scrollTo(0,0);
  heading.focus({preventScroll:true});
 }
 main.append(header,add(scene,guide,content));
 step();
}
