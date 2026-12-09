import {emptyProfile,normalizeProfile} from './model.js';
import {floralIcon} from './floral-icons.js';

const steps=[
 {key:'goals',question:'What would you like to focus on?',help:'Pick what matters to you.',options:[
  ['cycle','Periods and cycle','cycle'],
  ['pills','Pill routines','pill'],
  ['mood','Mood and energy','mood'],
  ['desire','Sexual desire','today'],
  ['hormones','Learning about hormones','guides']
 ]},
 {key:'pillTracking',question:'Would you like to track a pill schedule?',help:'Use the schedule from your own pack.',options:[
  [true,'Show pill tracking','pill'],
  [false,'Not right now','today']
 ]},
 {key:'context',question:'Would any of this make your guides more useful?',help:'This only helps choose guides, not diagnose or measure hormones.',options:[
  ['pcos','I have a clinician’s diagnosis of PCOS','insights'],
  ['hormonal-bc','I use hormonal contraception','pill'],
  ['clinician-care','I get care for another hormone-related condition','mood']
 ]}
];

/** Render a local-only draft. No preferences are written until onComplete resolves true. */
export function launchOnboarding({sheet,openSheet,node,add,button,primary,profile,onComplete,editing=false}){
 const draft=normalizeProfile(profile);
 const scene=node('section',null,'loom-profile-setup');
 const error=node('p','','error');
 error.setAttribute('role','alert');
 let index=0,pending=false;
 const isCurrent=()=>sheet.open&&sheet.contains(scene);
 function lockPositions(busy){
  for(const control of scene.querySelectorAll('button,input'))control.disabled=busy;
  const x=isCurrent()&&sheet.querySelector('.sheet-head .close');
  if(x)x.disabled=busy;
  scene.setAttribute('aria-busy',String(busy));
 }
 async function complete(nextProfile){
  if(pending||!isCurrent())return;
  pending=true;
  error.textContent='';
  lockPositions(true);
  try{
   if(await onComplete(normalizeProfile(nextProfile))===true){if(isCurrent())sheet.close();return;}
   if(isCurrent()&&!error.textContent)error.textContent='Could not save your preferences. Please try again.';
  }catch{
   if(isCurrent())error.textContent='Could not save your preferences. Please try again.';
  }finally{
   pending=false;
   if(isCurrent())lockPositions(false);
  }
 }
 function step(headingFocus=false){
  const {key,question,help,options}=steps[index];
  const multi=key!=='pillTracking';
  const last=index===steps.length-1;
  const current=multi?draft[key]:draft.pillTracking;
  const rail=node('div',null,'loom-profile-progress');
  rail.setAttribute('aria-hidden','true');
  for(let i=0;i<steps.length;i++){
   const part=node('i');
   part.dataset.progress=i<index?'done':i===index?'current':'next';
   rail.append(part);
  }
  const phase=node('p','Question '+(index+1)+' of '+steps.length+' · Optional','eyebrow');
  const heading=Object.assign(node('h3',question,'loom-profile-question'),{id:'loom-profile-question',tabIndex:-1});
  const hint=Object.assign(node('p',help,'muted'),{id:'loom-profile-hint'});
  const rows=node('fieldset',null,'loom-profile-choices');
  rows.setAttribute('aria-labelledby',heading.id);
  rows.setAttribute('aria-describedby',hint.id+' loom-profile-privacy');
  rows.dataset.question=key;
  for(const [value,name,glyph] of options){
   const input=Object.assign(node('input'),{
    type:multi?'checkbox':'radio',name:'loom-profile-'+key,value:String(value),
    checked:multi?current.includes(value):current===value
   });
   input.addEventListener('change',()=>{
    if(multi){
     draft[key]=input.checked?[...draft[key],value]:draft[key].filter(x=>x!==value);
    }else if(input.checked)draft.pillTracking=value;
   });
   rows.append(add(node('label',null,'loom-profile-option'),
    add(node('span',null,'loom-profile-symbol'),floralIcon(glyph)),node('span',name),input));
  }
  const advance=()=>{
   if(pending)return;
   if(last){void complete(draft);return;}
   index++;
   step(true);
  };
  const leaveBlank=()=>{
   draft[key]=multi?[]:null;
   advance();
  };
  const actions=add(node('div',null,'loom-profile-actions'),
   index>0&&button('Back',()=>{if(!pending){index--;step(true);}}),
   primary(last?(editing?'Save changes':'Finish setup'):'Continue',advance)
  );
  const skips=add(node('div',null,'loom-profile-skips'),
   button(index===0?'Skip question':'Prefer not to answer',leaveBlank,'quiet loom-profile-text'),
   !editing&&button('Skip setup',()=>void complete(emptyProfile()),'quiet loom-profile-text')
  );
  const privacy=Object.assign(node('p','On this device only, unless you export a backup.','loom-profile-privacy muted'),{id:'loom-profile-privacy'});
  error.textContent='';
  scene.replaceChildren(rail,phase,heading,hint,privacy,rows,error,actions,skips);
  if(headingFocus){
   sheet.scrollTop=0;
   heading.focus({preventScroll:true});
  }
 }
 function cancel(e){if(pending)e.preventDefault();}
 function cleanup(){
  sheet.removeEventListener('cancel',cancel);
  sheet.removeEventListener('close',cleanup);
  sheet.removeEventListener('loom:switch-sheet',cleanup);
 }
 step();
 openSheet('YOUR PREFERENCES',editing?'Make it yours':'Make Loom yours',scene);
 sheet.addEventListener('cancel',cancel);
 sheet.addEventListener('close',cleanup,{once:true});
 sheet.addEventListener('loom:switch-sheet',cleanup,{once:true});
 if(isCurrent())scene.querySelector('.loom-profile-question')?.focus({preventScroll:true});
}
