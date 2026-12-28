import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {editableDateCard} from './loom-date-card-editor.js';
import {mountDateInvite} from './loom-date-invite.js';
import {createWebCalendarGrant} from './loom-partner-google-auth.js';
import {makeNativeCalendarGrant} from './loom-partner-google-native-grant.js';
import {createPartnerGoogleCalendarPanel} from './loom-partner-google-panel.js';
import {createGoogleDateCoordinator} from './loom-partner-google-coordinator.js';
import {backArrow,floralIcon} from './floral-icons.js';
import {formatPartnerDate,groupPartnerDates,partnerDateKinds,partnerDateRepeat,partnerDateRepeatLabels} from './loom-partner-dates-model.js';

export function mountPartnerDates({node,add,button,primary,back,today,read,readShared=read,readPrivate,savedDates,save,remove,pairScope,draft=null,initialInviteId=null}){
 const root=node('section',null,'loom-partner-dates'), area=node('div',null,'partner-date-content');
 const live=node('p','','partner-date-status');live.setAttribute('role','status');
 const art=add(node('span',null,'partner-date-art'),floralIcon('dates'));art.setAttribute('aria-hidden','true');
 const title=node('h1','Partner dates');title.id='partner-dates-title';
 const privacy=node('p','','muted partner-date-privacy');
 const tagLine=node('p','Make time for each other.','muted');
 root.setAttribute('aria-labelledby',title.id);
 const headline=add(node('header',null,'partner-date-header'),art,add(node('div'),
  node('p','YOUR LOOM','eyebrow'),title,tagLine));
 const addDate=primary('Add a date',()=>edit());addDate.disabled=true;
 const toolsBack=backArrow(button,()=>{if(!handleBack())back()},'Back to Tools');
 const dock=add(node('div',null,'partner-date-dock'),addDate);
 dock.setAttribute('role','group');dock.setAttribute('aria-label','Date planner actions');
 root.append(add(node('div',null,'partner-date-top'),toolsBack),headline,privacy,live,area,dock);
 let entries=[],active=true,busy=false,confirming=false,loaded=false,changeEpoch=0,syncNotice=false,expiredScope=null,invite=null,inviteId=null,editor=null,editorBack=null;
 let google=null;
 const grant=pairScope?.()&&(globalThis.LoomAndroid?makeNativeCalendarGrant():createWebCalendarGrant());
 if(grant){
  const coordinator=createGoogleDateCoordinator({getScope:pairScope,grant,readPlans:readShared,today,makeTransport:grant.request?()=>grant.request:null});
  google=createPartnerGoogleCalendarPanel({grant,coordinator,today,loadFresh:readShared});
  root.insertBefore(google.root,area);
 }
 const closeInvite=()=>{if(!invite)return false;const id=inviteId;render();const target=[...area.querySelectorAll('[data-invite-date]')].find(b=>b.dataset.inviteDate===id);target?.focus({preventScroll:true});return true;};
 function openInvite(item){
  if(busy)return;
  dock.hidden=true;area.replaceChildren();inviteId=item.id;
  invite=mountDateInvite(area,{title:item.title,date:item.occurrence,initialTime:item.time,initialPlace:item.place,initialArt:item.inviteArt,initialTheme:item.inviteTheme,onClose:closeInvite,codec:()=>import('./loom-invite-gif.js').then(()=>globalThis.LoomGif)});
  invite.root.querySelector('h2').tabIndex=-1;invite.root.querySelector('h2').focus();
 }
 const focus=x=>x?.focus({preventScroll:true});
 function edit(item,idea=null){
  if(busy)return;
  changeEpoch++;
  const scope=pairScope?.(), privateOnly=Boolean(item?.privateDate||readPrivate&&!scope);
  live.textContent='';
  const form=node('form',null,'partner-date-editor');
  const titleInput=Object.assign(node('input'),{name:'title',type:'text',maxLength:80,required:true,value:item?.title||idea?.title||'',placeholder:'Dinner by the sea'});
  const day=Object.assign(node('input'),{name:'day',type:'date',min:'1900-01-01',max:'9999-12-31',required:true,value:item?.day||idea?.day||today()});
  const time=Object.assign(node('input'),{name:'time',type:'time',value:item?.time||idea?.time||''});
  const place=Object.assign(node('input'),{name:'place',type:'text',maxLength:120,value:item?.place||idea?.place||'',placeholder:'A venue or meeting spot'});
  const kind=Object.assign(node('select'),{name:'kind'});
  for(const [key,label] of Object.entries(partnerDateKinds))kind.append(Object.assign(node('option',label),{value:key}));
  kind.value=item?.kind||'date';
  const repeat=Object.assign(node('select'),{name:'repeat'});
  for(const [key,label] of Object.entries(partnerDateRepeatLabels))repeat.append(Object.assign(node('option',label),{value:key}));
  repeat.value=partnerDateRepeat(item||idea);
  const repeatHint=node('span','Repeats until you change or remove this date.','muted');
  repeatHint.id='partner-date-repeat-hint';repeatHint.hidden=repeat.value==='none';
  repeat.setAttribute('aria-describedby',repeatHint.id);
  repeat.addEventListener('change',()=>{repeatHint.hidden=repeat.value==='none';});
  const note=Object.assign(node('textarea'),{name:'note',maxLength:240,rows:3,value:item?.note||'',placeholder:'A place, an idea, or something to remember'});
  const labeled=(text,input)=>add(node('label'),node('span',text),input);
  const done=Object.assign(node('button',item?'Save changes':'Save date','primary'),{type:'submit'});
  const cancelEdit=()=>{if(!busy){render();focus(item?findEdit(item.id):addDate)}};
  const cancel=button('Cancel',cancelEdit);
  const editHeading=Object.assign(node('h2',item?'Edit your date':'Make a date'),{tabIndex:-1});
  const cardView=editableDateCard({node,add,button,fields:{title:titleInput,day,time,place},initial:item||idea||{}});
  editor?.stop();editor=cardView;editorBack=cancelEdit;
  const mode=node('p',privateOnly?'This plan stays on this device.':'Saving shares this plan and its note with your linked partner.','muted partner-date-privacy');
  const more=add(node('details',null,'loom-date-card-more'),node('summary','More details'),
   add(node('div',null,'partner-date-fields'),labeled('Type',kind),labeled('Repeat',repeat)),repeatHint,labeled('Note (optional)',note));
  form.classList.add('loom-card-date-form');
  form.append(editHeading,mode,cardView.card,more,add(node('div',null,'partner-date-dock loom-date-card-save'),cancel,done));
  if(idea?.planning){
   const suggestions=add(node('div',null,'partner-date-actions partner-date-ideas'),...[
    ['Sunset walk','Grab a drink and pick a quiet route.'],
    ['Dinner together','Choose a favorite meal to cook together.'],
    ['Movie night','Pick a film in advance and bring a snack.'],
   ].map(([name,detail])=>button(name,()=>{titleInput.value=name;note.value=detail;focus(day)})));
   form.insertBefore(add(node('div',null,'stack'),node('p','Pick an idea or make it your own.','muted'),suggestions),form.children[1]);
  }
  dock.hidden=true;headline.hidden=privacy.hidden=true;if(google)google.root.hidden=true;
  toolsBack.setAttribute('aria-label','Back to dates');toolsBack.title='Back to dates';
  area.replaceChildren(form);focus(editHeading);editHeading.scrollIntoView({block:'nearest'});
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(busy)return;
   busy=true;done.disabled=cancel.disabled=true;live.textContent='';
   const id=item?.id;
   try{
    const saved=await save({title:titleInput.value,day:day.value,time:time.value,place:place.value,kind:kind.value,note:note.value,repeat:repeat.value,...cardView.appearance()},id,{scope,privateOnly});
    if(!active)return;
    entries=saved;render();google?.update(sharedEntries(),true);live.textContent=id?'Changes saved.':'Date saved.';
    focus(id?findEdit(id):addDate);
   }catch(error){if(active)live.textContent=error.message||'Could not save the date.'}
   finally{busy=false;done.disabled=cancel.disabled=false}
  });
 }
 function findEdit(id){return [...area.querySelectorAll('[data-edit-date]')].find(b=>b.dataset.editDate===id)}
 function confirmRemoval(item){
  if(busy)return;
  changeEpoch++;confirming=true;live.textContent='';dock.hidden=true;
  const cancel=button('Keep date',()=>{render();focus(findEdit(item.id))});
  const drop=button('Remove date',async()=>{
   if(busy)return;
   busy=true;drop.disabled=cancel.disabled=true;
   try{
    const saved=await remove(item.id);
    if(active){entries=saved;render();google?.update(sharedEntries(),true);focus(addDate);live.textContent='Date removed.'}
   }catch(error){if(active)live.textContent=error.message||'Could not remove the date.'}
   finally{busy=false;drop.disabled=cancel.disabled=false}
  },'danger');
  const repeating=partnerDateRepeat(item)!=='none';
  area.replaceChildren(add(node('div',null,'partner-date-editor'),node('h2',repeating?'Remove this repeating date?':'Remove this date?'),
   node('p',item.title,'muted'),repeating&&node('p',item.privateDate?'Removes the whole series from this device.':'Removes the whole series from both calendars.','muted'),add(node('div',null,'partner-date-actions'),cancel,drop)));
  focus(cancel);
 }
 function card(item){
  const countdown=item.days===0?'Today':item.days===1?'Tomorrow':item.days>0?'In '+item.days+' days':'';
  const editButton=button('Edit',()=>edit(item));editButton.dataset.editDate=item.id;
  editButton.setAttribute('aria-label','Edit '+item.title);
  const removeButton=button('Remove',()=>confirmRemoval(item));removeButton.dataset.removeDate=item.id;removeButton.setAttribute('aria-label','Remove '+item.title);
  const repeat=partnerDateRepeat(item);
  const badge=add(node('div',null,'partner-date-meta'),node('span',partnerDateKinds[item.kind],'eyebrow'));
  if(item.privateDate)badge.append(node('span','Only on this device','muted partner-date-local'));
  if(countdown)badge.append(node('span',countdown,'partner-date-countdown'));
  const time=Object.assign(node('time',formatPartnerDate(item.occurrence)),{dateTime:item.occurrence});
  const card=add(node('li',null,'partner-date-card'),badge,node('h3',item.title),
   add(node('div',null,'partner-date-time'),time,item.time&&node('span',item.time,'muted'),...(repeat!=='none'?[node('span',partnerDateRepeatLabels[repeat],'muted')]:[])));
  if(item.place)card.append(node('p',item.place,'partner-date-note'));
  if(item.note)card.append(node('p',item.note,'partner-date-note'));
  if(item.savedCopy)return card;
  const inviteButton=button('Make invitation',()=>openInvite(item));inviteButton.dataset.inviteDate=item.id;
  card.append(add(node('div',null,'partner-date-actions'),inviteButton,editButton,removeButton));return card;
 }
 const sharedEntries=()=>entries.filter(item=>!item.privateDate);
 function describeMode(){
  const linked=Boolean(pairScope?.());
  title.textContent=linked?'Partner dates':'Date planner';
  tagLine.textContent=linked?'Make time for each other.':'Make time for something good.';
  privacy.textContent=linked?'Shared dates and notes are visible to your linked partner. Dates marked “Only on this device” stay private.':'No partner setup needed. Dates you add here stay on this device.';
 }
 function render(includeCurrent=false){
  confirming=false;describeMode();
  editor?.stop();editor=editorBack=null;
  headline.hidden=privacy.hidden=false;if(google)google.root.hidden=false;
  toolsBack.setAttribute('aria-label','Back to Tools');toolsBack.title='Back to Tools';
  invite?.stop();invite=null;inviteId=null;
  dock.hidden=false;area.replaceChildren();google?.update(sharedEntries());
  const {upcoming,past}=groupPartnerDates(entries,today());
  const group=(caption,items)=>add(node('section',null,'partner-date-group'),node('h2',caption),add(node('ul'),...items.map(card)));
  if(savedDates){
   const copies=node('div');
   area.append(copies);
   savedDates(includeCurrent).then(rows=>{
    if(!active||!copies.isConnected||!rows.length)return;
    const saved=groupPartnerDates(rows.map(row=>({...row,savedCopy:true})),today());
    const section=group('Saved dates · Read only',[...saved.upcoming,...saved.past]);
    if(pairScope?.()&&!includeCurrent)copies.append(add(node('details'),node('summary','Before reconnecting'),section));
    else copies.append(section);
    blank?.remove();
   }).catch(()=>{copies.textContent='Could not open saved dates on this device.'});
  }
  let blank;
  if(!entries.length){
   const empty=add(node('div',null,'partner-date-empty'),node('h2','Something to look forward to'),
    node('p','Save your next date, an anniversary, or a little milestone.','muted'));
   blank=empty;area.append(empty);return;
  }
  if(upcoming.length)area.append(group('Coming up',upcoming));
  else area.append(node('p','No upcoming dates.','muted'));
  if(past.length)area.append(group('Past dates',past));
 }
 function load(){
 describeMode();area.replaceChildren();live.textContent='Loading your dates…';
 read().then(value=>{
  if(!active)return;
  entries=value;loaded=true;live.textContent='';addDate.disabled=false;render();
  if(initialInviteId){const item=groupPartnerDates(entries,today()).upcoming.find(date=>date.id===initialInviteId);initialInviteId=null;if(item)openInvite(item);}
  else if(draft){const idea=draft;draft=null;edit(null,idea);}sync.wake();
 }).catch(error=>{if(active){
  if(savedDates){entries=readPrivate?.()||[];render(true)}
  live.textContent=error.message||'Could not load your dates.';area.append(button('Try again',load));
 }});
 }
 function handleBack(){if(editorBack){editorBack();return true}return closeInvite()}
 async function refreshLinked(){
  const scope=pairScope?.(),epoch=changeEpoch;if(!scope||editor||invite||confirming||busy)return;
  let latest;
  try{latest=await read()}catch(error){
   if(active&&pairScope?.()===scope&&changeEpoch===epoch&&!editor&&!invite&&!confirming&&!busy){
    syncNotice=true;
    if(error?.code==='expired'){
     expiredScope=scope;try{entries=readPrivate?.()||[]}catch{entries=[]}
     addDate.disabled=!readPrivate;render(true);
    }
    live.textContent=error.message||'Shared dates could not be updated.';
   }
   throw error;
  }
  // Never rebuild a screen under an unfinished date editor or invitation.
  if(!active||pairScope?.()!==scope||changeEpoch!==epoch||busy||editor||invite||confirming)return;
  if(syncNotice){live.textContent='';syncNotice=false;}
  if(loaded&&JSON.stringify(latest)===JSON.stringify(entries))return;
  const focused=document.activeElement;
  const focusedKey=focused?.dataset.editDate||focused?.dataset.inviteDate||focused?.dataset.removeDate;
  const target=focused?.dataset.editDate?'[data-edit-date]':focused?.dataset.inviteDate?'[data-invite-date]':'[data-remove-date]';
  entries=latest;loaded=true;live.textContent='';addDate.disabled=false;render();
  if(draft){const idea=draft;draft=null;edit(null,idea);return;}
  if(focusedKey)focus([...area.querySelectorAll(target)].find(x=>Object.values(x.dataset).includes(focusedKey))||addDate);
 }
 const sync=startPartnerForegroundSync(refreshLinked,{initialDelayMs:8000,canRun:()=>active&&Boolean(pairScope?.())&&pairScope?.()!==expiredScope});
 load();
 return {root,handleBack,stop(){active=false;sync.stop();editor?.stop();google?.stop();invite?.stop();invite=null;}};

}
