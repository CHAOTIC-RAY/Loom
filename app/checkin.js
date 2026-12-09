import {floralIcon} from './floral-icons.js';
import {choiceMotion} from './motion.js';
import * as M from './model.js';
import {mountMascot} from './mascot.js';

const topics=[
 ['mood','Mood','♡','How are you feeling today?'],
 ['energy','Energy','ϟ','How much energy do you have today?'],
 ['symptoms','Symptoms','✧','What have you noticed in your body?'],
 ['flow','Flow','◒','How would you describe your flow?'],
 ['notes','A private note','✎','What would you like to remember?'],
 ['pill','Pill','⊞','Did you take your pill?'],
 ['dates','Period dates','▦','When did the bleeding start?']
];
const desireTopic=['desire','Sex drive','personal','How is your sex drive today, compared with usual?'];
const choices={mood:M.moods,energy:['Low','Medium','High'],flow:M.flows,desire:['Lower than usual','About usual','Higher than usual']};

export function launchCheckin(date,H,startTopic){
 const {sheet,node,button,primary,add,openSheet,save,field,label,render,getData,confirmSheet,packEditor}=H;
 const journalMode=startTopic==='journal';
 const previous=document.activeElement;
 const returnId=previous?.id;
 const source=previous?.closest?.('.loom-dock,.bloom-stage') || (previous?.closest?.('.speech,.tile.pill-checkin-tile')&&document.querySelector('.bloom-stage'));
 const from=source?.getBoundingClientRect();
 const openMode=getData().settings.mode;
 let initial=M.periodOn(getData(),date),journalDraft=null;
 let current=getData().entries[date]||{}, mood=current.mood||'', changed=false, dateStart=initial?.start||date,dateEnd=initial?.end||date, pillDate=date, pending=false;
 const scene=node('section',null,'loom-talk'+(journalMode?' journal-talk':'')),stage=node('div',null,'talk-mascot'),body=node('div',null,'talk-body');
 const canvas=Object.assign(node('canvas'),{width:360,height:360,hidden:true});
 const art=Object.assign(node('img'),{src:'./assets/'+(M.forms[mood]||'Peony').toLowerCase()+'.webp',alt:''});
 stage.setAttribute('aria-hidden','true');add(stage,canvas,art);
 const question=node('h3',null,'talk-bubble');question.id='talk-question';question.tabIndex=-1;question.setAttribute('aria-live','polite');
 const meta=node('p',M.pretty(date,{weekday:'long',day:'numeric',month:'long'}),'talk-date');
 const answers=node('div',null,'talk-answers');answers.setAttribute('aria-labelledby','talk-question');
 const error=node('p','','error');error.setAttribute('role','alert');
 const footer=node('div',null,'talk-footer');
 add(body,question,answers,error,footer);add(scene,meta,stage,body);
 const reduce=()=>getData().settings.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
 function close(){if(!pending)sheet.close()}
 const canLogDesire=()=>{const goals=getData().settings.profile?.goals;return Boolean(current.desire)||(Array.isArray(goals)&&goals.includes('desire'))};
 function journalComposer(prompt) {
  const sameDate=date===M.dateKey();
  const opening=prompt||(current.notes?"Anything you'd like to add to this page?":sameDate?'What would you like to remember about today?':'What would you like to remember about this day?');
  display(opening);
  const promptRow=node('div',null,'journal-prompts');promptRow.setAttribute('role','group');promptRow.setAttribute('aria-label','Optional writing prompts');
  for(const [labelText,questionText] of [
   ['A little moment','What small moment do you want to remember?'],
   ['What helped','Was there anything that made this day easier?']
  ]){
   const pick=button(labelText,()=>{
    const active=pick.getAttribute('aria-pressed')==='true';
    for(const item of promptRow.children)item.setAttribute('aria-pressed','false');
    if(!active)pick.setAttribute('aria-pressed','true');
    question.textContent=active?opening:questionText;
   },'quiet journal-prompt');
   pick.setAttribute('aria-pressed','false');promptRow.append(pick);
  }
  const form=node('form',null,'talk-form journal-composer');
  const notes=Object.assign(node('textarea'),{name:'notes',id:'journal-note',value:journalDraft??current.notes??'',rows:4,maxLength:1800,placeholder:'Write a few words in your own voice…'});
  const privacy=node('p','Only saved on this device when you choose Save journal entry.','talk-hint');privacy.id='journal-note-help';
  notes.setAttribute('aria-describedby',privacy.id);
  const saveNote=Object.assign(node('button','Save journal entry','primary'),{type:'submit'});
  form.onsubmit=e=>{
   e.preventDefault();const value=notes.value.trim();
   if(!value){error.textContent='Write a few words before saving.';notes.focus({preventScroll:true});return}
   journalDraft=value;commit(patchValue('notes',value),'Journal entry saved',saveNote);
  };
  add(form,label('Your private note',notes),privacy,saveNote);
  add(answers,promptRow,form);
  const moodButton=button(current.mood?'Edit mood':'Add a mood',()=>{journalDraft=notes.value;ask('mood')});
  footer.append(moodButton);
  if(canLogDesire())footer.append(button(current.desire?'Edit sex drive':'Log sex drive',()=>{journalDraft=notes.value;ask('desire')}));
  if(Object.keys(current).length)footer.append(button('Remove entry',()=>{
   if(pending)return;
   sheet.classList.remove('talk-sheet');
   confirmSheet('Remove this journal entry?','This removes the note and check-in details for this day. Period dates and pill records stay.',
    async()=>{
     if(await save(x=>delete x.entries[date],'Journal entry removed',{render:false})){changed=true;sheet.close()}
    });
  },'talk-plain'));
 }
 function journalSaved(){
  journalDraft=null;
  display('Saved in your journal.');
  answers.append(node('p','This entry stays on this device.','talk-reply'));
  footer.append(primary('Done',close),button('Edit note',()=>journalComposer()));
  footer.append(button(current.mood?'Edit mood':'Add a mood',()=>ask('mood')));
 }
 function choose(prompt='What would you like to log right now?'){
  display(prompt);
  const tiles=node('div',null,'talk-topics talk-menu');
  const logged={mood:Boolean(current.mood),energy:Boolean(current.energy),symptoms:Boolean(current.symptoms?.length),flow:Boolean(current.flow),desire:Boolean(current.desire),notes:Boolean(current.notes),pill:Boolean(getData().pills[date]),dates:Boolean(M.periodOn(getData(),date))};
  for(const [id,title,glyph] of canLogDesire()?[...topics,desireTopic]:topics){
   const t=title==='Period dates'&&openMode==='pill'?'Bleeding dates':title;
   const b=button('',()=>ask(id),'talk-tile '+id);b.setAttribute('aria-label',t);if(logged[id])b.setAttribute('aria-description','Saved for this date');
   if(id==='desire')b.style.gridColumn='1 / -1';
   const badge=logged[id]?node('span',null,'talk-saved'):null;badge?.setAttribute('aria-hidden','true');
   add(b,floralIcon(id==='desire'?glyph:id,'talk-glyph'),node('span',t),badge);tiles.append(b);
  }
  answers.append(tiles);
  footer.append(button(changed?'Done':'Not now',close,'quiet'));
  if(Object.keys(current).length)footer.append(button('Remove check-in…',()=>{
   if(pending)return;
   sheet.classList.remove('talk-sheet');
   confirmSheet('Remove this check-in?','Period dates and pill records will stay.',()=>save(x=>delete x.entries[date],'Check-in removed',{close:true}));
  },'talk-plain'));
 }
 function display(prompt){
  question.textContent=prompt;answers.replaceChildren();footer.replaceChildren();error.textContent='';
  answers.className='talk-answers';
  if(sheet.open&&scene.isConnected){sheet.scrollTop=0;question.focus({preventScroll:true});choiceMotion(body);stage.dispatchEvent(new Event('loom:mascot-update'));}
 }
 function completed(summary,topic){
  changed=true;current=getData().entries[date]||{};mood=current.mood||'';initial=M.periodOn(getData(),dateStart)||initial;
  if(journalMode){if(summary==='Journal entry saved')journalSaved();else journalComposer(topic==='desire'?summary+'. Want to write a little more?':'Mood updated. Want to write a little more?');return}
  display('I’ve saved that. Want to log anything else?');
  answers.append(node('p',summary,'talk-reply'));
  footer.append(primary('Log something else',()=>choose('What else would you like to log?')),button('Done',close));
 }
 async function commit(fn,caption,submit,topic){
  if(pending)return;pending=true;submit.disabled=true;closeButton.disabled=true;
  try{if(await save(fn,null,{render:false})&&sheet.open)completed(caption,topic)}
  finally{pending=false;closeButton.disabled=false;if(submit.isConnected)submit.disabled=false}
 }
 function patchValue(key,val){return x=>{
  const row={...(x.entries[date]||{})};
  if((Array.isArray(val)&&!val.length)||val==='')delete row[key];else row[key]=val;
  if(row.mood||row.energy||row.flow||row.notes||row.desire||row.symptoms?.length)x.entries[date]=row;else delete x.entries[date];
 }}
 function ask(key,part=0){
  if(key==='desire'&&!canLogDesire()){if(journalMode)journalComposer();else choose();return}
  if(key==='pill'){
   const now=M.dateKey(),pack=M.packDay(getData(),pillDate),status=getData().pills[pillDate];
   if(part===1){
    display('Which day would you like to log?');
    const f=node('form',null,'talk-form'),input=field('date','dose-date',pillDate,{max:now,required:true}),next=node('button','Continue','primary');
    next.type='submit';f.onsubmit=e=>{e.preventDefault();pillDate=input.value;ask('pill')};add(f,label('Pill date',input),next);answers.append(f);footer.append(button('Back',()=>ask('pill')));return;
   }
   if(!pack){
    display('I don’t see a pack for that day.');
    answers.append(node('p','Set up the schedule from your own pack before logging a pill.','talk-hint'));
    footer.append(primary('Set up a pack',()=>{sheet.classList.remove('talk-sheet');packEditor()}),button('Choose another day',()=>ask('pill',1)),button('Back',()=>choose()));return;
   }
   display(pack.scheduled?'Did you take your pill?':'There’s no tablet scheduled for that day.');
   const packInfo=M.pretty(pillDate)+' · Pack day '+pack.day, state=status==='taken'?'Already logged as taken.':status==='skipped'?'Already logged as skipped.':'';
   answers.append(node('p',packInfo+(state?' · '+state:''),'talk-hint'));
   if(pack.scheduled){
    const row=node('div',null,'talk-topics');
    for(const [value,text] of [['taken','Taken'],['skipped','Skipped']]){
     const b=button(text,()=>commit(x=>M.dose(x,pillDate,value,now),'Pill logged as '+value,b),'primary');
     b.setAttribute('aria-pressed',String(status===value));row.append(b);
    }
    answers.append(row);
    if(status){const b=button('Undo pill entry',()=>commit(x=>M.dose(x,pillDate,null,now),'Pill entry cleared',b));answers.append(b);}
   }
   footer.append(button('Choose another day',()=>ask('pill',1)),button('Back',()=>choose()));return;
  }
  const [,title,,prompt]=key==='desire'?desireTopic:topics.find(t=>t[0]===key);
  if(key==='dates'&&dateStart>dateEnd)dateEnd=dateStart;
  display(part===1?'What’s the last day you want to record?':key==='desire'&&date!==M.dateKey()?'How was your sex drive that day, compared with usual?':prompt);
  const form=node('form',null,'talk-form');
  answers.append(form);
  const action=node('button',key==='dates'?(part?'Save dates':'Continue'):'Save '+(key==='notes'?'note':key==='desire'?'sex drive':key),'primary');action.type='submit';
  if(key==='dates'){
   const latest=M.dateKey(), dateInput=field('date',part?'end':'start',part?dateEnd:dateStart,{max:latest,min:part?dateStart:'',required:true});
   form.append(label(part?'Last day':'Start date',dateInput));
   if(!part){
    const ongoing=button('Still ongoing',()=>{
     if(!form.reportValidity())return;
     dateStart=dateInput.value;dateEnd=latest;
     commit(x=>M.periodRecord(x,{id:initial?.id||crypto.randomUUID(),kind:initial?.kind||(openMode==='pill'?'bleeding':'period'),start:dateStart,end:latest},latest),'Dates saved · recorded through today',ongoing);
    });
    form.append(node('p','Still ongoing? Loom can save the dates through today. Update the record later when it ends.','talk-hint'),ongoing);
   }
   form.onsubmit=e=>{
    e.preventDefault();if(part===0){dateStart=dateInput.value;if(dateEnd<dateStart)dateEnd=dateStart;ask(key,1);return}
    dateEnd=dateInput.value;
    commit(x=>M.periodRecord(x,{id:initial?.id||crypto.randomUUID(),kind:initial?.kind||(openMode==='pill'?'bleeding':'period'),start:dateStart,end:dateEnd},latest),'Dates saved · '+M.pretty(dateStart)+' to '+M.pretty(dateEnd),action);
   };
  }else if(key==='notes'){
   const notes=Object.assign(node('textarea'),{name:'notes',value:current.notes||'',maxLength:1800,rows:4,placeholder:'A few words are enough.'});
   form.append(label('Private note',notes));
   form.onsubmit=e=>{e.preventDefault();const value=notes.value.trim();if(!value&&!current.notes){error.textContent='Write a note, or go back to skip this.';return}commit(patchValue(key,value),value?'Private note saved':'Private note cleared',action)};
  }else{
   const multiple=key==='symptoms', vals=multiple?M.symptoms:choices[key];
   const fieldset=node('fieldset',null,'talk-choices'+(multiple?' many':''));fieldset.setAttribute('aria-label',title);
   if(multiple)form.append(node('p','Choose any that apply.','talk-hint'));
   if(key==='desire'){
    const hint=node('p','Optional. Choose what feels right for you, or skip. Saved only on this device.','talk-hint');hint.id='talk-desire-hint';fieldset.setAttribute('aria-describedby',hint.id);form.append(hint);
   }
   for(const value of !multiple&&current[key]?[...vals,'']:vals){
    const i=field(multiple?'checkbox':'radio',multiple?'symptom':key,value);
    i.checked=multiple?Boolean(current.symptoms?.includes(value)):current[key]===value;
    if(key==='mood')i.onchange=()=>{if(i.checked){mood=i.value;stage.dispatchEvent(new Event('loom:mascot-update'))}};
    add(fieldset,add(node('label',null,'choice'),i,node('span',value||'Clear entry')));
   }
   form.append(fieldset);
   form.onsubmit=e=>{
    e.preventDefault();const f=new FormData(form), value=multiple?f.getAll('symptom'):f.get(key);
    if(value===null||multiple&&!value.length&&!current.symptoms?.length){error.textContent=multiple?'Pick a symptom, or go back to skip this.':'Pick an answer, or go back to skip this.';return}
    if(key==='desire'&&value!==''&&!vals.includes(value)){error.textContent='Choose an answer, or skip.';return}
    const text=key==='desire'?(value?'Sex drive saved':'Sex drive entry cleared'):multiple?(value.join(', ')||'Symptoms cleared'):value||'Entry cleared';
    commit(patchValue(key,value),text,action,key);
   };
  }
  form.append(action);
  footer.append(button(key==='desire'?'Skip':'Back',()=>{if(pending)return;mood=current.mood||'';if(key==='dates'&&part===1)ask(key,0);else if(journalMode)journalComposer();else choose()} ,'quiet'));
 }
 if(journalMode)journalComposer();else if(startTopic)ask(startTopic);else choose();
 sheet.classList.add('talk-sheet');
 openSheet(journalMode?'PRIVATE JOURNAL':'PRIVATE CHECK-IN',journalMode?'Write with Loom':'With Loom',scene);
 const closeButton=sheet.querySelector('.close');
 const viewport=window.visualViewport;
 function fitSheet(){if(viewport){sheet.style.setProperty('--talk-viewport-height',viewport.height+'px');sheet.style.setProperty('--talk-viewport-bottom',Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px');}sheet.classList.toggle('talk-compact',Boolean(viewport&&viewport.height<480));}
 fitSheet();viewport?.addEventListener('resize',fitSheet,{passive:true});
 function releaseViewport(){viewport?.removeEventListener('resize',fitSheet);sheet.classList.remove('talk-compact');sheet.style.removeProperty('--talk-viewport-height');sheet.style.removeProperty('--talk-viewport-bottom');sheet.removeEventListener('close',releaseViewport);sheet.removeEventListener('loom:switch-sheet',releaseViewport);}
 sheet.addEventListener('close',releaseViewport);sheet.addEventListener('loom:switch-sheet',releaseViewport);
 const preventCancel=e=>{if(pending)e.preventDefault()};
 sheet.addEventListener('cancel',preventCancel);
 sheet.addEventListener('close',()=>{
  sheet.removeEventListener('cancel',preventCancel);
  sheet.classList.remove('talk-sheet');
  if(changed){
   render();
   const selector=previous?.classList?.contains('loom-dock')?'.loom-dock':previous?.classList?.contains('bloom-stage')?'.bloom-stage':previous?.classList?.contains('speech')?'.speech':null;
   const replacement=returnId&&document.getElementById(returnId);
   const target=replacement||(journalMode&&document.getElementById('journal-dock'))||(selector&&document.querySelector(selector));
   if(target&&!target.hidden&&target.tabIndex!==-1)target.focus({preventScroll:true});else document.querySelector('main')?.focus({preventScroll:true});
  }
 },{once:true});
 question.focus({preventScroll:true});
 if(from&&from.width&&from.height&&!reduce()&&stage.animate){
  const to=stage.getBoundingClientRect(),dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
  const scale=Math.max(.3,Math.min(1.25,Math.min(from.width,from.height)/Math.min(to.width,to.height)));
  stage.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',opacity:.45},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.75,.24,1)'});
 }
 const release=mountMascot(stage,()=>mood,reduce);const clean=()=>{release();sheet.removeEventListener('close',clean);sheet.removeEventListener('loom:switch-sheet',clean)};sheet.addEventListener('close',clean);sheet.addEventListener('loom:switch-sheet',clean);
}
