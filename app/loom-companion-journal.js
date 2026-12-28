import {velvetBudSource} from './mascot.js';
import {dateKey} from './model.js';
import {decorateTypewriter} from './loom-typewriter.js';
import {companionNoteLimit,readCompanionJournal,saveCompanionNote,deleteCompanionNote} from './companion-journal-storage.js';
const prompts=[
 'What’s one thing you want to remember about today?',
 'What felt easy today? What took a little more from you?',
 'What’s one small thing you’d like to make room for tomorrow?'
];
const dateFormat=new Intl.DateTimeFormat(undefined,{dateStyle:'long'});
const clock=new Intl.DateTimeFormat(undefined,{timeStyle:'short'});
export function journalHome({el,add,btn,portrait,openBook,controls,feed,start,expanded=false}){
 const home=el('section',null,'journal-home');
 const avatar=Object.assign(el('img'),{src:portrait,alt:'',width:68,height:68});
 if(portrait===velvetBudSource)avatar.classList.add('companion-journal-mascot');
 const header=add(el('header',null,'journal-masthead'),el('h1','Journal'),avatar);
 const scope=el('div',null,'journal-scope');
 scope.setAttribute('role','group');scope.setAttribute('aria-label','Notebook');
 const title=add(el('div',null,'journal-home-title'),el('h2','My pages'));
 if(openBook){
  const personal=btn('Private',()=>title.scrollIntoView({block:'nearest'}));personal.setAttribute('aria-current','page');
  add(scope,personal,btn('Shared',()=>openBook('shared')));
 }
 if(controls){
  const search=btn('',()=>{
   controls.hidden=!controls.hidden;
   search.setAttribute('aria-expanded',String(!controls.hidden));
   if(!controls.hidden)controls.querySelector('input[type=search]')?.focus();
  },'journal-search-button');
  controls.hidden=!expanded;
  search.setAttribute('aria-label','Search and filter pages');
  search.setAttribute('aria-expanded',String(expanded));
  title.append(search);
 }
 const book=openBook&&btn('Private daily notepad',()=>openBook('private'),'journal-notebook-link');
 if(book)book.setAttribute('aria-label','Open private daily notepad');
 start.classList.add('journal-page-action');
 return add(home,header,openBook&&scope,title,controls,feed,book,add(el('div',null,'journal-page-footer'),start));
}
export function journalRow({el,add,day,title,subtitle,body}){
 const stamp=Object.assign(el('time'),{dateTime:day});
 const date=new Date(day+'T12:00:00');
 stamp.setAttribute('aria-label',dateFormat.format(date));
 add(stamp,el('span',String(date.getDate())),el('small',date.toLocaleDateString(undefined,{month:'short'})));
 const summary=add(el('summary'),stamp,add(el('span',null,'journal-page-label'),el('strong',title),el('small',subtitle)));
 return add(el('details',null,'journal-day'),summary,...body);
}
export function mountCompanionJournal({mount,preview,el,add,btn,status,onNewEntry,openBook,discreet}){
 const scope=preview?'preview':'paired', sections=el('div',null,'companion-journal-workspace');
 const notice=status();notice.classList.add('companion-journal-status');
 let entries=[], loaded=false, composer=null, promptIndex=0, pristine='', saving=false, query='', selected='';
 const batch=20;
 let limit=batch;
 mount.append(notice,sections);
 function showEditor(entry,trigger){
  composer=null;
  const message=el('p',null,'companion-journal-prompt');message.hidden=true;
  const input=Object.assign(el('textarea'),{name:'companion-note',maxLength:companionNoteLimit,rows:6,value:entry?.body??'',placeholder:'Write a few words…',required:true});
  input.setAttribute('aria-describedby','companion-journal-prompt');message.id='companion-journal-prompt';message.setAttribute('aria-live','polite');
  const form=el('form',null,'companion-journal-editor');
  const save=el('button','Save entry','primary');save.type='submit';save.disabled=!input.value.trim();
  const next=btn('Ask Ember',()=>{
   message.textContent=prompts[promptIndex];message.hidden=false;
   promptIndex=(promptIndex+1)%prompts.length;
   next.textContent='Another prompt';hide.hidden=false;
  });
  const hide=btn('Hide prompt',()=>{message.hidden=hide.hidden=true;message.textContent='';next.textContent='Ask Ember';next.focus()});hide.hidden=true;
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
    document.getElementById('companion-journal-start')?.focus({preventScroll:true});
   }catch(err){notice.textContent=err.message;save.disabled=cancel.disabled=next.disabled=input.disabled=false;input.focus()}
   finally{saving=false}
  };
  input.setAttribute('aria-label','Your private entry');
  const head=add(el('header',null,'companion-editor-head'),cancel,el('h1','Private page','eyebrow'),save);
  pristine=input.value;
  composer=add(form,head,el('p',dateFormat.format(new Date(entry?.createdAt??Date.now())),'eyebrow'),message,input,add(el('div',null,'toolbar'),next,hide,count));
  render();
  decorateTypewriter(input,{role:'partner'});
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
  if(composer){sections.replaceChildren(composer);return}
  const start=btn('New page',()=>showEditor(null,'companion-journal-start'),'primary');start.id='companion-journal-start';start.disabled=!loaded;
  const feed=el('div',null,'journal-feed'),total=el('p',null,'muted');
  const home=controls=>sections.replaceChildren(journalHome({el,add,btn,portrait:velvetBudSource,openBook,controls,feed,start,expanded:Boolean(query||selected)}));
  if(!entries.length){
   if(loaded)feed.append(el('p','Your private pages will appear here.','muted'));
   home();return;
  }
  total.setAttribute('role','status');
  const search=Object.assign(el('input'),{type:'search',value:query,placeholder:'Search entries',autocomplete:'off',spellcheck:false});
  search.setAttribute('aria-label','Search your private entries');
  const date=Object.assign(el('input'),{type:'date',value:selected,max:dateKey()});
  date.setAttribute('aria-label','Filter entries by date');
  const clear=btn('Clear filters',()=>{search.value=date.value='';limit=batch;refresh();search.focus()});
  const more=btn('Show earlier entries',()=>{
   const previous=limit;limit+=batch;refresh();
   feed.querySelectorAll('summary')[previous]?.focus({preventScroll:true});
  });
  const sorted=[...entries].sort((a,b)=>b.createdAt-a.createdAt);
  function refresh(){
   query=search.value;selected=date.value;clear.hidden=!query&&!selected;
   const term=query.trim().toLocaleLowerCase();
   const matches=sorted.filter(entry=>(!selected||dateKey(new Date(entry.createdAt))===selected)&&entry.body.toLocaleLowerCase().includes(term));
   total.textContent=matches.length===1?'1 entry':matches.length+' entries';
   feed.replaceChildren();
   if(!matches.length)feed.append(el('p','No entries match. Try another date or search term.','muted'));
   more.hidden=matches.length<=limit;
   for(const entry of matches.slice(0,limit)){
    const day=new Date(entry.createdAt),key=dateKey(day);
    const title=discreet?'Private page':entry.body.split('\n',1)[0].slice(0,80);
    const page=journalRow({el,add,day:key,title,subtitle:clock.format(day),body:[noteCard(entry,day)]});
    page.querySelector('summary').id='companion-open-'+entry.id;
    feed.append(page);
   }
   feed.append(more);
  }
  search.oninput=date.onchange=()=>{limit=batch;refresh()};
  home(add(el('section',null,'companion-journal-search'),add(el('div',null,'companion-filters'),search,date),add(el('div',null,'companion-results'),total,clear)));
  refresh();
 }
 function noteCard(entry,day){
   const time=el('time',clock.format(day),'eyebrow');time.dateTime=day.toISOString();
   const edit=btn('Edit',()=>showEditor(entry,'companion-open-'+entry.id));edit.id='companion-edit-'+entry.id;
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
