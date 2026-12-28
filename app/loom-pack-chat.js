import {chatMascot} from './loom-chat-mascot.js';
import {dateKey,shift,validDate} from './model.js';

const steps=[
 {key:'name',label:'Pack name',ask:'What name is printed on your pack?',hint:'You can use the label you recognize. Loom won’t guess the schedule from a name.',placeholder:'Type the name on the pack',max:70},
 {key:'start',label:'Pack start date',ask:'When does this pack start?',hint:'Type today, yesterday, or the exact date as YYYY-MM-DD.',placeholder:'e.g. today or YYYY-MM-DD',max:32},
 {key:'count',label:'Scheduled tablet days',ask:'How many days have a tablet on your schedule?',hint:'Use your own pack’s instructions. Count placebo tablets only if you want to track them.',placeholder:'Type the number of scheduled days',max:40},
 {key:'breakDays',label:'Days with no tablet',ask:'Are there any days with no tablet after that?',hint:'Type the number of days, or 0 if your confirmed schedule has no break.',placeholder:'Type a number or “no break”',max:40},
 {key:'leaflet',label:'Official leaflet link',ask:'Want to keep a link to your leaflet?',hint:'Optional. Paste the HTTPS link for your exact product, or skip.',placeholder:'Paste the leaflet link',max:2048}
];
const clean=s=>typeof s==='string'?s.trim():'';
const uncertain=/^(?:i (?:do not|don['’]t) know|i(?:['’]m| am) not sure|not sure|no idea|unknown|need to check|check (?:the |my )?leaflet)(?:\b|$)/iu;
export function parsePackAnswer(key,input,{today=dateKey()}={}){
 const value=clean(input),lower=value.toLowerCase().replace(/[.!]$/u,'').trim();
 if(uncertain.test(lower))return key==='leaflet'?{kind:'answer',value:''}:{kind:'check'};
 if(key==='name'){
  if(!value||value.length>70||/[\u0000-\u001f\u007f]/u.test(value))return {kind:'error',message:'Enter a pack name of up to 70 characters.'};
  return {kind:'answer',value};
 }
 if(key==='start'){
  const date=lower==='today'?today:lower==='yesterday'?shift(today,-1):value;
  if(!validDate(date)||date<'1900-01-01'||date>'9998-12-31')return {kind:'error',message:'Use today, yesterday, or a valid date in YYYY-MM-DD format.'};
  return {kind:'answer',value:date};
 }
 if(key==='count'||key==='breakDays'){
  const none=key==='breakDays'&&/^(?:none|no breaks?|zero|no break days)$/u.test(lower);
  const number=lower.match(/^([0-9]{1,3})(?:\s+(?:days?|tablets?|tablet days?|break days?))?$/u)?.[1];
  const n=none?0:number===undefined?NaN:Number(number),min=key==='count'?1:0,max=key==='count'?120:30;
  if(!Number.isInteger(n)||n<min||n>max)return {kind:'error',message:'Enter one whole number between '+min+' and '+max+'.'};
  return {kind:'answer',value:n};
 }
 if(key==='leaflet'){
  if(!value||lower==='skip'||lower==='no link')return {kind:'answer',value:''};
  try{
   const url=new URL(value);
   if(value.length<=2048&&url.protocol==='https:'&&url.hostname&&!url.username&&!url.password)return {kind:'answer',value:url.href};
  }catch{}
  return {kind:'error',message:'Paste an HTTPS link to the leaflet, or skip this question.'};
 }
 return {kind:'error',message:'That answer wasn’t saved.'};
}

export function mountPackChat({pack,sheet,node,add,button,primary,openSheet,sourceLink,avatar,onSave}){
 const draft=pack?{name:pack.name,start:pack.start,count:pack.count,breakDays:pack.breakDays,leaflet:pack.leaflet||''}:{};
 let cycleHormonal=pack?.cycleHormonal===true;
 const chat=node('section',null,'loom-pack-chat');
 const history=node('div',null,'loom-pack-history');history.setAttribute('aria-label','Your answers so far');
 const active=node('div',null,'loom-pack-active');
 const error=node('p','','error');error.setAttribute('role','alert');
 let index=0,editingFromReview=false,saving=false;
 const beforeClose=e=>{if(saving)e.preventDefault()};
 const release=()=>{sheet.classList.remove('loom-pack-sheet');sheet.removeEventListener('cancel',beforeClose);sheet.removeEventListener('close',release);sheet.removeEventListener('loom:switch-sheet',release)};
 const showValue=(step,value)=>step.key==='leaflet'?(value?'Leaflet link added':'No link added'):String(value);
 function historyUntil(end){
  history.replaceChildren();
  const progress=node('div',null,'pack-progress');
  progress.setAttribute('aria-hidden','true');
  for(let i=0;i<steps.length;i++)progress.append(node('i',null,i<=index?'filled':''));
  history.append(progress);
  if(!end&&index<steps.length)return;
  const preview=node('div',null,'pack-preview');
  preview.append(node('p','YOUR PACK PREVIEW','eyebrow'),node('h3',draft.name||'Your pack'));
  if(draft.start)preview.append(node('p','Starts '+draft.start,'muted'));
  if(draft.count){
   const days=draft.count,rest=draft.breakDays??0;
   const strip=node('div',null,'pack-days');strip.setAttribute('aria-hidden','true');
   for(let i=0;i<days+rest;i++)strip.append(node('i',null,i<days?'tablet':'break'));
   preview.append(strip,node('p',days+' scheduled'+(draft.breakDays==null?'':' · '+rest+' without a tablet'),'muted'));
  }
  history.append(preview);
 }
 function focusQuestion(heading){
  heading.tabIndex=-1;
  if(chat.isConnected){
   heading.focus({preventScroll:true});
   heading.scrollIntoView({block:'nearest'});
  }
 }
 function showPause(){
  const heading=node('h3','Let’s pause here.');
  const footer=node('div',null,'loom-pack-actions');
  const close=button('Close setup',()=>sheet.close());
  add(footer,primary('Back to question',draw),close);
  const help=add(node('section',null,'loom-pack-composer'),
   node('p','Check the leaflet for your exact pack or ask your pharmacist or prescriber. Nothing has been saved.','muted'),
   draft.leaflet&&sourceLink('Open your saved leaflet link',draft.leaflet),footer);
  active.replaceChildren(add(node('div',null,'loom-pack-bubble'),node('p','Loom','eyebrow'),heading),help,error);
  focusQuestion(heading);
 }
 function draw(){
  error.textContent='';
  if(index>=steps.length){review();return;}
  const step=steps[index];
  historyUntil(index);
  const heading=node('h3',step.ask);
  const reply=Object.assign(node('input'),{
   name:step.key,id:'loom-pack-answer',type:'text',maxLength:step.max,value:String(draft[step.key]??''),
   placeholder:step.placeholder,autocomplete:'off',spellcheck:false
  });
  reply.setAttribute('autocorrect','off');reply.setAttribute('enterkeyhint','next');
  if(step.key==='count')reply.inputMode='numeric';
  if(step.key==='leaflet')reply.inputMode='url';
  const hint=Object.assign(node('p',step.hint,'muted'),{id:'loom-pack-answer-hint'});
  reply.setAttribute('aria-describedby',hint.id);
  const label=Object.assign(node('label','Your reply','loom-pack-sr'),{htmlFor:reply.id});
  const send=Object.assign(node('button','Reply','primary'),{type:'submit'});
  const form=add(node('form',null,'loom-pack-composer'),hint,label,add(node('div',null,'loom-pack-input-row'),reply,send));
  function advance(value){
   const parsed=parsePackAnswer(step.key,value);
   if(parsed.kind==='check'){showPause();return;}
   if(parsed.kind==='error'){error.textContent=parsed.message;reply.focus({preventScroll:true});return;}
   draft[step.key]=parsed.value;
   index=editingFromReview?steps.length:index+1;editingFromReview=false;draw();
  }
  form.addEventListener('submit',e=>{e.preventDefault();advance(reply.value)});
  const actions=add(node('div',null,'loom-pack-actions'),
   (index>0||editingFromReview)&&button('Back a step',()=>{index=editingFromReview?steps.length:index-1;editingFromReview=false;draw();}),
   step.key==='leaflet'?button('Skip link',()=>advance('')):button('I don’t know',showPause));
  add(form,actions);
  active.replaceChildren(add(node('div',null,'loom-pack-bubble'),node('p','Loom · '+(index+1)+' of '+steps.length,'eyebrow'),heading),form,error);
  focusQuestion(heading);
 }
 function review(){
  const heading=node('h3','Does this match your pack?');
  historyUntil(0);
  const fields=node('dl',null,'loom-pack-review');
  for(const [i,step] of steps.entries()){
   const edit=button('Change',()=>{index=i;editingFromReview=true;draw()});
   edit.setAttribute('aria-label','Change '+step.label.toLowerCase());
   fields.append(add(node('div',null,'loom-pack-review-row'),node('dt',step.label),node('dd',showValue(step,draft[step.key])),edit));
  }
  const hormonal=Object.assign(node('input'),{type:'checkbox',checked:cycleHormonal});
  hormonal.onchange=()=>{cycleHormonal=hormonal.checked;};
  const hormoneChoice=add(node('label',null,'field'),node('span','This pack is hormonal contraception or another hormone medicine that can affect bleeding.'),hormonal);
  const save=primary('Save confirmed pack',async()=>{
   if(saving)return;
   saving=true;error.textContent='';
   const controls=[...chat.querySelectorAll('button,input'),sheet.querySelector('.close')].filter(Boolean);
   for(const e of controls)e.disabled=true;
   try{await onSave({...draft,...(cycleHormonal?{cycleHormonal:true}:{})});}
   catch(e){if(chat.isConnected)error.textContent=e.message;}
   finally{saving=false;for(const e of controls)e.disabled=false;}
  });
  const questions=button('Check the leaflet first',showPause);
  const panel=add(node('section',null,'loom-pack-composer'),fields,hormoneChoice,
   node('p','Save only if you’ve checked this schedule against your own pack or confirmed it with a pharmacist or prescriber. Loom doesn’t set doses.','muted'),
   add(node('div',null,'loom-pack-actions'),save,questions));
  active.replaceChildren(add(node('div',null,'loom-pack-bubble'),node('p','Loom · Review','eyebrow'),heading),panel,error);
  focusQuestion(heading);
 }
 if(avatar)chat.append(chatMascot(node,avatar));
 chat.append(history,active);
 draw();openSheet('PILL SCHEDULE',pack?'Edit your pack':'Set up your pack',chat);
 sheet.classList.add('loom-pack-sheet');

 sheet.addEventListener('cancel',beforeClose);
 sheet.addEventListener('close',release);
 sheet.addEventListener('loom:switch-sheet',release);
 const heading=chat.querySelector('h3');if(heading)focusQuestion(heading);
}
