import {velvetBudSource} from './mascot.js';
import {dateKey} from './model.js';
import {companionNoteLimit,readCompanionJournal,saveCompanionNote,deleteCompanionNote} from './companion-journal-storage.js';
const prompts=[
 'What’s one thing you want to remember about today?',
 'What felt easy today? What took a little more from you?',
 'What’s one small thing you’d like to make room for tomorrow?'
];
const dateFormat=new Intl.DateTimeFormat(undefined,{dateStyle:'long'});
const clock=new Intl.DateTimeFormat(undefined,{timeStyle:'short'});
export function mountCompanionJournal({mount,preview,el,add,btn,heading,status,onNewEntry}){
 const scope=preview?'preview':'paired', sections=el('div',null,'companion-journal-workspace');
 const notice=status();notice.classList.add('companion-journal-status');
 let entries=[], loaded=false, composer=null, promptIndex=0, pristine='', saving=false, query='', selected='';
 const batch=20;
 let limit=batch;
 const caption=preview?'Practice writing a sample note. This notebook is separate from both real journals.':
  'Journal entries stay private on this device. Use the shared notebook to write together.';
 mount.append(heading('MY PRIVATE NOTEBOOK','Your journal',caption),notice,sections);
 const art=()=>Object.assign(el('img',null,'companion-journal-mascot'),{src:velvetBudSource,alt:'',width:108,height:108});
 function showEditor(entry,usePrompt,trigger){
  composer=null;
  const context=el('div',null,'companion-journal-exchange'), message=el('p',usePrompt?prompts[promptIndex]:'Take your time. This page is yours.','companion-journal-prompt');
  const input=Object.assign(el('textarea'),{name:'companion-note',maxLength:companionNoteLimit,rows:6,value:entry?.body??'',placeholder:'Write a few words…',required:true});
  input.setAttribute('aria-describedby','companion-journal-prompt');message.id='companion-journal-prompt';message.setAttribute('aria-live','polite');
  const form=el('form',null,'companion-journal-editor');
  const save=el('button','Save entry','primary');save.type='submit';save.disabled=!input.value.trim();
  const next=btn('Another prompt',()=>{promptIndex=(promptIndex+1)%prompts.length;message.textContent=prompts[promptIndex]});
  const cancel=btn('Cancel',()=>{if(!canLeave())return;composer=null;render();document.getElementById(trigger)?.focus()});
  const count=el('span',null,'muted companion-note-length');
  input.oninput=()=>{save.disabled=!input.value.trim();count.textContent=input.value.length+' / '+companionNoteLimit};
  input.oninput();
  form.onsubmit=async e=>{
   e.preventDefault();if(!input.value.trim())return;
   saving=save.disabled=cancel.disabled=next.disabled=input.disabled=true;notice.textContent='';
   try{
    entries=await saveCompanionNote(scope,input.value,entry?.id);if(!entry)void onNewEntry?.();
    if(!entry||!input.value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))query=selected='';
    composer=null;render();notice.textContent='Entry saved on this device.';
    document.getElementById(trigger)?.focus();
   }catch(err){notice.textContent=err.message;save.disabled=cancel.disabled=next.disabled=input.disabled=false;input.focus()}
   finally{saving=false}
  };
  const label=add(el('label',null,'field'),el('span','Your private entry'),input);
  pristine=input.value;
  composer=add(form,add(context,art(),message),label,count,add(el('div',null,'toolbar'),save,cancel,!entry&&next));
  render();
  input.focus({preventScroll:true});
  form.scrollIntoView({block:'nearest'});
 }
 function confirmDelete(entry,card,toolbar,trigger){
  const cancel=btn('Keep entry',()=>{confirmation.remove();toolbar.hidden=false;trigger.focus()});
  const remove=btn('Delete entry',async()=>{
   remove.disabled=cancel.disabled=true;notice.textContent='';
   try{entries=await deleteCompanionNote(scope,entry.id);render();notice.textContent='Entry deleted.';document.getElementById('companion-journal-start')?.focus()}
   catch(err){notice.textContent=err.message;remove.disabled=cancel.disabled=false}
  },'danger');
  const confirmation=add(el('div',null,'companion-delete-confirm'),el('p','Delete this note from this device? This can’t be undone.'),add(el('div',null,'toolbar'),cancel,remove));
  toolbar.hidden=true;card.append(confirmation);cancel.focus();
 }
 function render(){
  const start=btn('Write with Ember',()=>showEditor(null,true,'companion-journal-start'),'primary');start.id='companion-journal-start';
  const blank=btn('Write on my own',()=>showEditor(null,false,'companion-journal-blank'));blank.id='companion-journal-blank';
  const welcome=add(el('section',null,'companion-journal-front'),art(),add(el('div',null,'companion-journal-front-copy'),
   el('h2','A page for yourself'),el('p','Start with a prompt from Ember or write freely.','muted'),add(el('div',null,'toolbar'),start,blank)));
  sections.replaceChildren(composer||welcome);
  if(!loaded){start.disabled=blank.disabled=true;return}
  if(!composer&&!entries.length){sections.append(add(el('section',null,'journal-empty'),el('h2','A fresh page'),el('p','Your private entries will appear here.','muted')));return}
  if(composer)return;
  const feed=el('div',null,'journal-feed'),total=el('p',null,'muted');
  total.setAttribute('role','status');
  const search=Object.assign(el('input'),{type:'search',value:query,placeholder:'Search entries',autocomplete:'off',spellcheck:false});
  search.setAttribute('aria-label','Search your private entries');
  const date=Object.assign(el('input'),{type:'date',value:selected,max:dateKey()});
  date.setAttribute('aria-label','Filter entries by date');
  const clear=btn('Clear filters',()=>{search.value=date.value='';limit=batch;refresh();search.focus()});
  const more=btn('Show earlier entries',()=>{
   const previous=limit;limit+=batch;refresh();
   feed.querySelectorAll('article')[previous]?.focus({preventScroll:true});
  });
  const sorted=[...entries].sort((a,b)=>b.createdAt-a.createdAt);
  function refresh(){
   query=search.value;selected=date.value;clear.hidden=!query&&!selected;
   const term=query.trim().toLocaleLowerCase();
   const matches=sorted.filter(entry=>(!selected||dateKey(new Date(entry.createdAt))===selected)&&entry.body.toLocaleLowerCase().includes(term));
   total.textContent=matches.length===1?'1 entry':matches.length+' entries';
   feed.replaceChildren();
   if(!matches.length)feed.append(el('p','No entries match. Try another date or search term.','muted'));
   let last='';
   more.hidden=matches.length<=limit;
   for(const entry of matches.slice(0,limit)){
    const day=new Date(entry.createdAt),key=dateKey(day);
    if(last!==key)feed.append(el('h3',dateFormat.format(day),'journal-date-heading'));
    last=key;
    feed.append(noteCard(entry,day));
   }
  }
  search.oninput=date.onchange=()=>{limit=batch;refresh()};
  sections.append(add(el('section',null,'companion-journal-search'),el('h2','Your entries'),add(el('div',null,'companion-filters'),search,date),add(el('div',null,'companion-results'),total,clear)),feed,more);
  refresh();
 }
 function noteCard(entry,day){
   const time=el('time',clock.format(day),'eyebrow');time.dateTime=day.toISOString();
   const edit=btn('Edit',()=>showEditor(entry,false,'companion-edit-'+entry.id));edit.id='companion-edit-'+entry.id;
   edit.setAttribute('aria-label','Edit note from '+dateFormat.format(day));
   const remove=btn('Delete',()=>confirmDelete(entry,card,toolbar,remove));
   remove.setAttribute('aria-label','Delete note from '+dateFormat.format(day));
   const toolbar=add(el('div',null,'toolbar'),edit,remove);
   const card=add(el('article',null,'journal-entry journal-paper companion-journal-entry'),time,el('p',entry.body,'companion-journal-note'),toolbar);
   card.tabIndex=-1;
   return card;
 }
 function canLeave(){
  return !saving&&(!composer||composer.elements.namedItem('companion-note').value===pristine||confirm('Leave this page and discard the unsaved changes?'));
 }
 async function load(){
  notice.textContent='Opening your notebook…';render();
  try{entries=await readCompanionJournal(scope);loaded=true;notice.textContent='';render()}
  catch(err){notice.textContent=err.message;sections.append(btn('Try opening again',load))}
 }
 load();
 return canLeave;
}
