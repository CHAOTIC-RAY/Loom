import {emptyProfile,normalizeProfile,normalizeMemory} from './model.js';
import {floralIcon} from './floral-icons.js';
import {renderSetupMaterials} from './loom-setup-materials.js';
import {renderSetupMemoryNote} from './loom-setup-memory-note.js';
import {renderPillLookup} from './loom-pill-lookup.js';

const questions=[
 {key:'goals',multi:true,question:'What would you like to track?',hint:'Choose what matters to you.',form:'peony',options:[
  ['cycle','Periods and cycle'],['pills','Pill routines'],['mood','Mood and energy'],
  ['desire','Sexual desire'],['hormones','Learning about hormones']
 ]},
 {key:'pillTracking',question:'Do you want pill tracking?',hint:'Use the schedule from your own pack.',form:'tulip',options:[
  [true,'Yes, show pill tracking'],[false,'Not right now']
 ]},
 {key:'context',multi:true,question:'What should Loom keep in mind?',hint:'Select any that apply. This helps Loom suggest guides and know when to pause calendar estimates.',form:'poppy',options:[
  ['pcos',"I've been diagnosed with PCOS"],['hormonal-bc','I use hormonal contraception'],
  ['hormone-meds','I currently take other hormone medicine that may affect my cycle'],
  ['clinician-care','I get care for another hormone-related condition']
 ]},
 {key:'checkinStyle',question:'How should check-ins feel?',form:'cosmos',options:[
  ['brief','Quick and simple'],['reflective','More room to reflect']
 ]},
 {key:'memoryTopics',multi:true,question:'What should Loom remember?',hint:'Choose topics for future guide suggestions.',form:'peony',options:[
  ['cycle','Cycle basics'],['pills','Pill routines'],['mood','Mood and energy'],
  ['desire','Sexual wellbeing'],['hormones','Hormone education']
 ]}
];
const pillQuestion={key:'pillProduct',question:'Which pill do you take?',form:'tulip'};
const cloudQuestion={key:'cloud',question:'Want AI follow-ups?',form:'peony'};
// Illustration is tied to the question, never to the person's choices.
const actionArt=Object.freeze({
 goals:'focus-compass',pillTracking:'pill-routine',pillProduct:'pill-routine',context:'guide-lens',
 checkinStyle:'checkin-cards',memoryTopics:'memory-book',cloud:'quiet-spark'
});
const poseSrc=name=>'./assets/questionnaire-art/'+name+'.svg';

/** This draft lives only in setup. Nothing saves until the final action. */
export function launchOnboarding({main,node,add,button,primary,sourceLink,profile,memory,onComplete,onExit,editing=false,casualReflectionConsent=false,casualReflectionSupported=true,showCloudQuestion=true,casualReflectionDisclosure=null}){
 const draft={...normalizeProfile(profile),memoryTopics:[]};
 const pillDraft={query:'',id:draft.pillProduct??null};
 const availableSteps=()=>[...questions.slice(0,2),...(draft.pillTracking===true?[pillQuestion]:[]),...questions.slice(2),...(casualReflectionSupported&&showCloudQuestion?[cloudQuestion]:[])];
 const savedMemory=normalizeMemory(memory),savedTopics=savedMemory.topics;
 const noteDraft={text:''};
 let reflectionOptIn=casualReflectionConsent===true;
 const scene=node('section',null,'loom-profile-setup');
 const guide=node('figure',null,'loom-profile-character');
 guide.setAttribute('aria-hidden','true');
 const content=node('div',null,'loom-profile-content');
 const footer=node('footer',null,'loom-profile-footer loom-setup-dock');
 const header=node('header',null,'loom-profile-header loom-setup-header');
 const headerMeta=node('div',null,'loom-profile-progress');
 const exit=button('',()=>{if(pending)return;if(editing)onExit();else void complete(emptyProfile(),[],false);},'quiet loom-setup-close');
 const closeLabel=editing?'Cancel setup changes':'Skip setup';
 exit.setAttribute('aria-label',closeLabel);
 add(exit,floralIcon('close'),node('span',closeLabel,'loom-setup-sr'));
 add(header,add(node('div',null,'loom-setup-header-content'),node('h1',editing&&draft.completed?'Your preferences':'Set up Loom','loom-setup-header-title'),headerMeta),exit);
 function updateHeader(current,total){
  const rail=Object.assign(node('progress'),{max:total,value:current});rail.setAttribute('aria-label','Questionnaire progress');
  headerMeta.replaceChildren(add(node('p',null,'loom-profile-progress-label'),node('span',current?'Step '+current+' of '+total:'Getting started'),node('span','Optional')),rail);
 }
 const error=node('p','','error');
 error.setAttribute('role','alert');
 let index=-1,pending=false;
 const isCurrent=()=>main.dataset.page==='Setup'&&main.contains(scene);
 function lockChoices(busy){
  for(const control of [...scene.querySelectorAll('button,input,textarea'),...footer.querySelectorAll('button')])control.disabled=busy;
  exit.disabled=busy;
  scene.setAttribute('aria-busy',String(busy));
 }
 async function complete(nextProfile,topics=[],completed=true,note=null){
  if(pending||!isCurrent())return;
  pending=true;error.textContent='';lockChoices(true);
  try{
   const options={};
   if(completed&&casualReflectionSupported)options.casualReflectionConsent=reflectionOptIn;
   if(await onComplete({...normalizeProfile(nextProfile),completed},[...topics],note,Object.keys(options).length?options:undefined)===true)return;
  }catch{/* Leave the draft intact if saving fails. */}
  finally{
   pending=false;
   if(isCurrent())lockChoices(false);
  }
  if(isCurrent())error.textContent='Could not save your preferences. Please try again.';
 }
 function disclosure(key,title,makeBody){
  const panel=node('details',null,'loom-profile-disclosure');
  panel.dataset.setupDisclosure=key;
  const summary=add(node('summary'),node('span',title),node('span',null,'loom-profile-disclosure-mark'));
  summary.lastElementChild.setAttribute('aria-hidden','true');
  panel.append(summary);
  panel.addEventListener('toggle',()=>{
   if(panel.open&&panel.childElementCount===1)panel.append(makeBody());
  });
  return panel;
 }
 function reflectionChoice(){
  const checkbox=Object.assign(node('input'),{type:'checkbox',id:'loom-setup-cloud-reflection',checked:reflectionOptIn});
  const title=Object.assign(node('span',casualReflectionDisclosure?'Allow AI follow-ups':'Use optional cloud reflection'),{id:'loom-setup-cloud-title'});
  const details=Object.assign(node('p',casualReflectionDisclosure||'Private access code required. The AI provider receives only a general topic, such as stress, not what you type, your journal or health logs. You can change this in Settings.','muted'),{id:'loom-setup-cloud-details'});
  checkbox.setAttribute('aria-labelledby',title.id);
  checkbox.setAttribute('aria-describedby',details.id);
  checkbox.addEventListener('change',()=>{if(!pending)reflectionOptIn=checkbox.checked});
  return add(node('div',null,'loom-profile-reflection'),details,add(node('label',null,'loom-profile-option loom-profile-cloud-reflection'),title,checkbox));
 }
 function questionChoices({key,multi,options},heading,hint){
  const rows=node('fieldset',null,'loom-profile-choices');
  rows.setAttribute('aria-labelledby',heading.id);
  if(hint)rows.setAttribute('aria-describedby',hint.id);
  rows.dataset.question=key;
  for(const [value,label] of options.filter(([value])=>key!=='memoryTopics'||!savedTopics.includes(value))){
   const input=Object.assign(node('input'),{
    type:multi?'checkbox':'radio',name:'loom-profile-'+key,value:String(value),
    checked:multi?draft[key].includes(value):draft[key]===value
   });
   input.addEventListener('change',()=>{
    if(multi)draft[key]=input.checked?[...draft[key],value]:draft[key].filter(x=>x!==value);
    else if(input.checked)draft[key]=value;
   });
   rows.append(add(node('label',null,'loom-profile-option'),node('span',label),input));
  }
  return rows.childElementCount?rows:node('p','These topics are already in Loom memory. You can edit them in Settings.','muted');
 }
 function intro(){
  scene.dataset.step='intro';
  updateHeader(0,availableSteps().length);
  guide.dataset.form='peony';
  guide.replaceChildren(Object.assign(node('img',null,'loom-profile-peony'),{src:poseSrc('hello-garland'),width:512,height:512,alt:''}));
  const heading=Object.assign(node('h2',"Let's make Loom yours",'loom-profile-question'),{id:'loom-profile-question',tabIndex:-1});
  const start=primary('Get started',()=>{if(!pending){index=0;step();}});
  content.replaceChildren(add(node('div',null,'loom-profile-prompt'),heading,
   node('p','A few quick questions help me tailor your check-ins and guides to what matters to you.','loom-profile-intro-copy'),
   node('p','Skip anything you\'d rather not answer.','muted loom-profile-intro-note')));
  footer.replaceChildren(error,add(node('div',null,'loom-profile-actions loom-setup-nav'),start));
  window.scrollTo(0,0);
  heading.focus({preventScroll:true});
 }
 function step(){
  if(index<0){intro();return;}
  const steps=availableSteps();
  const item=steps[index],{key,question,hint:hintText,form,multi}=item;
  const last=index===steps.length-1;
  scene.dataset.step=key;
  const mascot=Object.assign(node('img',null,'loom-profile-peony'),{src:poseSrc(actionArt[key]),width:512,height:512,alt:''});
  guide.dataset.form=form;
  guide.replaceChildren(mascot);
  updateHeader(index+1,steps.length);
  const heading=Object.assign(node('h2',question,'loom-profile-question'),{id:'loom-profile-question',tabIndex:-1});
  const hint=hintText?Object.assign(node('p',hintText,'muted'),{id:'loom-profile-hint'}):null;
  function advance(){
   if(pending)return;
   if(last){void complete(draft,draft.memoryTopics,true,noteDraft.text.trim());return;}
   index++;step();
  }
  function skip(){
   if(pending)return;
   if(editing){
    if(key==='cloud')reflectionOptIn=casualReflectionConsent===true;
    else if(key==='memoryTopics'){draft.memoryTopics=[];noteDraft.text=''}
    else {draft[key]=normalizeProfile(profile)[key];if(key==='pillProduct')pillDraft.id=draft[key]}
   }else if(key==='cloud')reflectionOptIn=false;
   else if(key==='pillProduct'){if(!draft.pillProduct)pillDraft.id=null;}
   else draft[key]=multi?[]:null;
   advance();
  }
  const skipButton=button(editing?'Keep current':'Skip for now',skip,'quiet loom-profile-text loom-setup-skip');
  const actions=add(node('div',null,'loom-profile-actions loom-setup-nav'),
    button('Back',()=>{if(!pending){index--;step();}},'quiet loom-profile-back'),skipButton,
    primary(last?(editing&&draft.completed?'Save changes':'Finish setup'):'Continue',advance));
  const fields=key==='cloud'?reflectionChoice():key==='pillProduct'?renderPillLookup({node,add,button,sourceLink,state:pillDraft,onSelect:id=>{if(id)draft.pillProduct=id;else delete draft.pillProduct;}}):questionChoices(item,heading,hint);
  const extra=key==='goals'?disclosure('note','Add a private note',()=>renderSetupMemoryNote({node,add,previous:savedMemory.notes,state:noteDraft})):
   key==='context'?disclosure('guides','Find guides',()=>renderSetupMaterials({node,add,button,sourceLink})):null;
  error.textContent='';
  content.replaceChildren(add(node('div',null,'loom-profile-prompt'),heading,hint,fields));
  if(extra)content.append(extra);
  footer.replaceChildren(error,actions);
  window.scrollTo(0,0);
  heading.focus({preventScroll:true});
 }
 main.append(header,add(scene,guide,content),footer);
 step();
}
