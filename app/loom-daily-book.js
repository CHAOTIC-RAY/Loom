import {decorateTypewriter} from './loom-typewriter.js';
import {dateKey,pretty} from './model.js';
import {bookStorage} from './storage.js';
import {libraryView} from './loom-book-library.js';
import {writingSession} from './loom-book-session.js';
import {templates,bookName} from './loom-book-templates.js';
import {pagesOf,bookClient,emptyPage,hasContent,prompts,pageId,notebookScope,linkedBookScopes} from './loom-book-model.js';
import {pickPhoto,notebookPhoto} from './loom-photo-input.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {floralIcon,backArrow} from './floral-icons.js';

const stamp=day=>pretty(day,{day:'numeric',month:'long',year:'numeric'});
const el=(tag,text,className)=>Object.assign(document.createElement(tag),{textContent:text??'',className:className??''});
const action=(text,fn,cls='quiet')=>Object.assign(el('button',text,cls),{type:'button',onclick:fn});
const opposite=role=>role==='owner'?'partner':'owner';
// Both authors see the same starter for a calendar date, including offline.
// A question becomes ordinary, editable text only when someone inserts it.
const starters=[
 'What tiny detail from today would you save for us in a photograph?',
 'Which of our ordinary routines would you miss most on a trip?',
 'What did you almost tell me today, before the day got busy?',
 'If we had an hour together tomorrow, where would you take me?',
 'Which sound always takes you back to a moment we shared?',
 'What was the last thing we laughed about that still makes you smile?',
 'What did I do recently that made your day a little easier?',
 'Which meal would you love to learn to make together?',
 'What did you notice about me when we first met?',
 'Which of our small traditions deserves a name?',
 'When did you feel most like yourself this week?',
 'What part of tomorrow would you like a little company for?',
 'If we wrote a postcard from today, what would be on the front?',
 'Which place feels like ours, even if we only went there once?',
 'What would you put on a playlist for a slow evening together?',
 'What is one thing you would like me to ask you about more often?',
 'Which of our photos has a story the picture leaves out?',
 'What was a small win you want us to celebrate?',
 'When do you find it easiest to talk to me?',
 'If we went for a walk tonight, what would you want to talk about?',
 'Which little thing do I do that you can spot from across a room?',
 'What could we try together for the first time this month?',
 'Where would you take me for breakfast on a day with no plans?',
 'Which memory of us would make a good opening scene for a film?',
 'What is one thing we have learned to do well together?',
 'When did you last think of me while we were apart?',
 'What would a good rainy afternoon together look like?',
 'Which words would you like us to remember from this week?'
];
export function notebookQuestion(day,offset=0){
 const ordinal=Date.parse(day+'T00:00:00Z')/86400000;
 return starters[((ordinal+offset)%starters.length+starters.length)%starters.length];
}
const sticker=(name,cls='book-art')=>Object.assign(el('img',null,cls),{
 src:'./assets/partner-memory-stickers/'+name+'.webp',alt:'',decoding:'async'
});
const portrait=author=>sticker(author==='owner'?'pia-big-heart':'ember-air-mail','book-portrait');
const contributor=(author,title)=>{
 const byline=el('div',null,'book-author');
 byline.append(portrait(author),el('p',title,'eyebrow'));
 return byline;
};

// Home always opens the shared workspace; the Journal shortcut opens the
// separate, local-only notebook. Neither route publishes a page implicitly.
export function bookCard({openBook,compact=false}){
 const mode=compact?'shared':'private';
 const card=el('section',null,'panel daily-book-card');
 const open=action(mode==='shared'?'Shared notebook':'Private notebook',()=>openBook(mode),'quiet book-launch');
 const mark=el('span',null,'book-launch-icon');mark.append(sticker(compact?'together-love-note':'ember-book-break'));
 const copy=el('span',null,'book-launch-copy');
 copy.append(el('span','DAILY NOTEPAD','eyebrow'),el('strong',mode==='shared'?'Shared notebook':'Private notebook'),el('span',mode==='shared'?'Write together, one book at a time.':'A little room just for you.','muted'));
 open.replaceChildren(mark,copy,floralIcon('next'));
 open.setAttribute('aria-label',mode==='shared'?'Open shared daily notepad':'Open private daily notepad');
 card.append(open);
 return card;
}
export function mountDailyBook({role,getPair,historySlot,exchange,mode='shared',onBack,onConnect,onWishlist}){
 const pair=getPair(),client=pair&&bookClient(getPair,exchange);
 // A local slot selects the saved pages and drafts, never an exchange client.
 const scope=notebookScope(mode,pair||{slot:historySlot}),isShared=mode==='shared';
 const hasPages=isShared&&scope!==notebookScope('shared',null);
 const root=el('section',null,'daily-book daily-book-page'),status=el('p','','book-status'),content=el('div',null,'book-content');
 root.setAttribute('aria-label','Daily notepad');status.setAttribute('role','status');
 root.dataset.bookMode=mode;
 const header=el('header',null,'book-heading'),toolbar=el('div',null,'book-toolbar');
 const back=backArrow(action,()=>leave(onBack),'Back','book-back');toolbar.append(back);
 if(isShared&&onWishlist){
  const wish=action('Wishlist',()=>leave(onWishlist),'quiet book-wishlist');
  wish.prepend(floralIcon('bookmark'));toolbar.append(wish);
 }
 const title=el('div',null,'book-title');
 title.append(el('p',isShared?'A library for two':'A page for you','eyebrow'),el('h1',isShared?'Shared notebook':'Private notebook'));
 header.append(title,sticker(isShared?'together-love-note':'ember-book-break'));
 const connection=el('div',null,'book-connection');
 connection.append(el('span',null,'book-connection-dot'),el('span',isShared?(pair?'Only you see drafts until you share.':'Unlinked. Drafts stay on this device.'):'Private entries stay on this device.'));
 if(isShared&&!pair&&onConnect)connection.append(action('Connect',()=>leave(onConnect),'quiet book-connect-link'));
 const shelf=action('Books',()=>leave(showShelf));
 const today=action(isShared?'Write':'Today',()=>leave(()=>load(dateKey()))),archive=action('Past pages',()=>leave(showArchive));
 const tabs=el('nav',null,'book-segment book-time-tabs');tabs.setAttribute('aria-label','Notebook pages');if(isShared)tabs.append(shelf);tabs.append(today,archive);
 const partnerPage=action('Partner’s page',()=>{
  const target=content.querySelector('.book-peer');
  if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start'})}
 },'quiet book-jump');
 partnerPage.hidden=true;
 if(hasPages)tabs.append(partnerPage);
 const notice=el('p','','book-sync-notice');notice.setAttribute('role','status');
 root.append(toolbar,header,connection,tabs,notice,status,content);
 let active=dateKey(),version=0,busy=false,day=dateKey(),editor=null,saving=Promise.resolve(),sync,stopped=false;
 let lastWrite=saving,leaving=false,invalid=false;
 const customBooks=new Set();
 const library=isShared&&libraryView({role,scope,content,el,action,sticker,pageView,live:()=>active==='books'&&!stopped,
  write:(book,template,index)=>leave(()=>load(dateKey(),{book,template,index})),customBooks});
 async function showShelf(){
  active='books';editor=null;version++;tabState(null);status.textContent='';
  await library.refresh(true);
 }
 let archiveMonth='',archiveAuthor='';
 const key=(day,author)=>scope+':'+pageId(day,author);
 const sharing=()=>isShared&&Boolean(pair)&&getPair()?.slot===scope;
 const live=rev=>rev===version&&!stopped&&root.isConnected;
 const visible=()=>!stopped&&root.isConnected;
 const report=error=>{if(!stopped)status.textContent=error.message||'Could not update the book.'};
 // Never navigate away while the most recent keystroke is still queued locally.
 async function leave(next){
  if(leaving||busy||stopped||invalid)return;
  leaving=true;
  try{
   let pending;
   do{pending=lastWrite;await pending}while(pending!==lastWrite);
   if(!stopped&&!busy)await next();
  }catch(error){report(error)}
  finally{leaving=false}
 }
 function tabState(isToday){
  partnerPage.hidden=true;
  root.scrollTop=0;
  shelf.setAttribute('aria-pressed',String(isToday===null));
  today.setAttribute('aria-pressed',String(isToday===true));archive.setAttribute('aria-pressed',String(isToday===false));
 }
 function pageView(title,page,author=role,draft=false){
  const article=el('article',null,'book-paper');
  article.append(contributor(author,title+(draft?' · Draft on device':'')));
  if(isShared){
   const template=templates.find(t=>t.id===page.template);
   article.append(el('h3',[bookName(page),template?.title].filter(Boolean).join(' · ')));
  }
  if(page.prompt)article.append(el('h3',prompts[page.prompt]));
  article.append(el('p',page.text,'book-text'));
  if(page.photos.length){
   const strip=el('div',null,'book-photos');
   page.photos.forEach((src,i)=>strip.append(Object.assign(el('img'),{src,alt:'Notebook photo '+(i+1)})));
   article.append(strip);
  }
  return article;
 }
 async function showArchive(){
  active=null;editor=null;const rev=++version;
  tabState(false);content.replaceChildren();status.textContent='';
  await saving;
  const scopes=await linkedBookScopes(bookStorage,role,scope);
  if(isShared)scopes.add(notebookScope('shared',null));
  const ids=await bookStorage(role);
  if(!live(rev))return;
  const groups=new Map();
  for(const id of ids){
   const [link,when]=id.split(':');
   if(when.slice(0,10)>dateKey()||(link===scope&&when.slice(0,10)===dateKey())||!scopes.has(link))continue;
   const date=when.slice(0,10),group=link+':'+date;
   if(!groups.has(group))groups.set(group,{link,date,authors:new Set()});
   groups.get(group).authors.add(when.slice(11));
  }
  if(!groups.size){
   const blank=el('div',null,'book-empty');
   blank.append(sticker('ember-book-break'),el('h2','One day at a time'),el('p','Today’s writing and photos will appear here after midnight.'));
   content.append(blank);
   return;
  }
  const rows=[...groups.values()].sort((a,b)=>b.date.localeCompare(a.date));
  const filters=el('div',null,'book-filters'),monthMenu=el('select'),authorMenu=el('select');
  monthMenu.setAttribute('aria-label','Filter by month');monthMenu.append(new Option('All months',''));
  const months=[...new Set(rows.map(({date})=>date.slice(0,7)))];
  for(const month of months)monthMenu.append(new Option(pretty(month+'-01',{month:'long',year:'numeric'}),month));
  if(!months.includes(archiveMonth))archiveMonth='';
  monthMenu.value=archiveMonth;filters.append(monthMenu);
  if(isShared){
   authorMenu.setAttribute('aria-label','Filter by author');
   authorMenu.append(new Option('All days',''),new Option('I wrote',role),new Option('Partner wrote',opposite(role)),new Option('Both wrote','both'));
   authorMenu.value=archiveAuthor;filters.append(authorMenu);
  }
  const results=el('p',null,'book-filter-result');results.setAttribute('role','status');
  const reset=action('Clear filters',()=>{monthMenu.value=authorMenu.value='';filter();monthMenu.focus()});
  const listing=el('div',null,'book-archive');
  content.append(filters,results,reset,listing);
  const entries=[];
  function filter(){
   archiveMonth=monthMenu.value;archiveAuthor=authorMenu.value;
   let matches=0;
   const included=new Set();
   for(const {entry,heading,date,authors} of entries){
    const byAuthor=!archiveAuthor||(archiveAuthor==='both'?authors.size===2:authors.has(archiveAuthor));
    entry.hidden=!byAuthor||!date.startsWith(archiveMonth);
    if(!entry.hidden){matches++;included.add(heading)}
   }
   for(const heading of listing.querySelectorAll('.book-month'))heading.hidden=!included.has(heading);
   results.textContent=matches?matches+(matches===1?' day':' days'):'No pages match these filters.';
   reset.hidden=matches>0;
  }
  monthMenu.onchange=authorMenu.onchange=filter;
  let month='';
  let heading;
  for(const {link,date,authors} of rows){
   if(month!==date.slice(0,7)){
    month=date.slice(0,7);heading=el('h2',pretty(date,{month:'long',year:'numeric'}),'book-month');listing.append(heading);
   }
   const entry=el('details',null,'book-entry');
   const summary=el('summary'),stampEl=Object.assign(el('time',pretty(date,{weekday:'long',day:'numeric',month:'short'})),{dateTime:date});
   const people=el('span',null,'book-contributors');
   for(const author of [role,opposite(role)])if(authors.has(author)){
    const face=portrait(author);face.alt=author===role?'My page':'Partner’s page';people.append(face);
   }
   summary.append(stampEl,people,floralIcon('next'));
   if(link!==scope&&isShared)summary.append(el('small',link===notebookScope('shared',null)?'Unlinked draft':'Earlier connection'));
   entry.append(summary);
   entry.ontoggle=async()=>{
    if(!entry.open||entry.children.length>1)return;
    const spread=el('div',null,'book-spread');entry.append(spread);
    try{
     for(const author of isShared?[role,opposite(role)]:[role]){
      const stored=await bookStorage(role,link+':'+pageId(date,author));
      if(stored)for(const leaf of pagesOf(stored.page))spread.append(pageView(author===role?'Me':'Partner',leaf,author,isShared&&stored.dirty));
     }
    }catch(error){spread.remove();report(error)}
   };
   listing.append(entry);
   entries.push({entry,heading,date,authors});
  }
  filter();
 }
 async function load(date,requested){
  active=date;editor=null;const rev=++version;
  tabState(true);status.textContent='';content.replaceChildren();
  await saving;
  if(!live(rev))return;
  const mine=key(date,role),other=key(date,opposite(role));
  const [stored,theirs,unlinkedDraft]=await Promise.all([bookStorage(role,mine),hasPages?bookStorage(role,other):null,hasPages?bookStorage(role,notebookScope('shared',null)+':'+pageId(date,role)):null]);
  if(!live(rev))return;
  let revision=stored?.revision||0,dirty=stored?.dirty||false;
  let page=stored?.page||emptyPage(),session;
  const paper=el('article',null,'book-paper book-editor');
  const prompt=el('select');prompt.setAttribute('aria-label','Writing template');
  prompts.forEach((text,i)=>prompt.append(new Option(text,i)));
  prompt.value=String(page.prompt);
  const notes=Object.assign(el('textarea'),{rows:6,maxLength:1800,value:page.text,placeholder:isShared?'One moment I want to remember with you…':'Something I want to remember…'});
  notes.setAttribute('aria-label','My daily note');
  const photos=el('div',null,'book-photos'),peer=el('div',null,'book-peer');
  peer.tabIndex=-1;peer.setAttribute('role','region');peer.setAttribute('aria-label','Your partner’s page');
  const starter=el('aside',null,'book-starter');
  if(isShared){
   let offset=0;
   const question=el('p',notebookQuestion(date),'book-starter-copy');
   question.setAttribute('aria-live','polite');
   const insert=action('Use question',null);
   const next=action('Another',()=>{question.textContent=notebookQuestion(date,++offset)});
   const controls=el('div',null,'book-starter-actions');
   controls.append(insert,next);
   starter.append(el('p','Today’s question','eyebrow'),question,controls);
   session=writingSession({initial:page,requested,el,action,change:changed,report,live:()=>live(rev),question,starter,customBooks});
  }
  const count=el('span','','book-count'),draftBadge=el('span','','book-draft-badge');
  const warning=el('div',null,'book-conflict stack');
  const saveState=el('p','','book-local-state');saveState.setAttribute('role','status');
  const retry=action('Retry saving',()=>changed(true),'quiet book-retry');retry.hidden=true;
  function showPeer(row){
   partnerPage.hidden=!row;
   if(!hasPages||!pair&&!row){peer.hidden=true;return}
   peer.hidden=false;
   if(row){
    const write=action('Back to my page',()=>{const field=paper.querySelector('textarea');field.focus({preventScroll:true});field.scrollIntoView({block:'center'})},'quiet book-return');
    const shared=pagesOf(row.page).map(p=>pageView('From your partner',p,opposite(role)));
    shared.at(-1).append(write);peer.replaceChildren(...shared);return;
   }
   const empty=el('article',null,'book-paper book-peer-empty');empty.append(contributor(opposite(role),'From your partner'),sticker(role==='owner'?'ember-air-mail':'pia-big-heart'),el('p','Their page will appear here once they share it.','muted'));peer.replaceChildren(empty);
  }
  showPeer(theirs);
  const review=el('div',null,'book-review');
  const preview=action('Review pages',()=>{
   review.replaceChildren(el('h2','Ready to share?'),el('p','Your partner will see these pages in their books. This replaces what you shared today.'));
   for(const leaf of pagesOf(page))review.append(pageView('Me',leaf));
   review.append(action('Keep editing',()=>{review.hidden=true;paper.hidden=false;preview.focus()}),share);
   review.hidden=false;paper.hidden=true;root.scrollTop=0;
  },'primary');
  review.hidden=true;
  const share=action('Save & share',async()=>{
   if(invalid||!sharing()||!live(rev)||date!==dateKey()||busy||!hasContent(page)||warning.childElementCount)return;
   busy=true;refresh();
   const snapshot=structuredClone(page);
   try{
    await lastWrite;
    const next=await client.write(date,revision,snapshot);
    revision=next;
    dirty=JSON.stringify(snapshot)!==JSON.stringify(page);
    try{await persist()}catch{
     if(live(rev)){retry.hidden=false;status.textContent='Page shared, but the local copy could not be updated.';}
     return;
    }
    if(live(rev)){
     status.textContent=dirty?'Previous edit shared. New changes remain a draft.':'Page saved and shared.';
     if(!dirty)saveState.textContent='Saved on this device.';
    }
   }catch(e){if(live(rev))status.textContent='Could not share. Your draft stays open here. '+(e.message||'Try again.')}
   finally{busy=false;review.hidden=true;paper.hidden=false;refresh()}
  },'primary');
  const addPhoto=action('Add photo',()=>pickPhoto(source=>{
   if(!live(rev)||dateKey()!==date||page.photos.length>=2)return;
   page.photos.push(notebookPhoto(source));changed();paintPhotos();
  },report));
  function paintPhotos(){
   photos.replaceChildren();
   page.photos.forEach((src,i)=>{
    const figure=el('figure'),remove=action('Remove',()=>{page.photos.splice(i,1);changed();paintPhotos();addPhoto.focus()});
    remove.setAttribute('aria-label','Remove photo '+(i+1));
    figure.append(Object.assign(el('img'),{src,alt:'Photo '+(i+1)}),remove);photos.append(figure);
   });
   addPhoto.disabled=page.photos.length>=2;
   addPhoto.textContent=addPhoto.disabled?'2 photos added':page.photos.length?'Add second photo':'Add photo';
  }
  function refresh(){
   if(!isShared)starter.hidden=true;
   share.hidden=!isShared||!pair;share.disabled=!sharing()||busy||!hasContent(page)||!dirty||Boolean(warning.childElementCount);
   share.textContent=busy?'Sharing…':revision&&!dirty?'Saved & shared':revision?'Save & share changes':'Save & share';
   shelf.disabled=today.disabled=archive.disabled=busy;
   preview.hidden=share.hidden;preview.disabled=share.disabled||invalid;
   preview.textContent=revision&&!dirty?'Saved & shared':'Review & share';
   review.querySelectorAll('button').forEach(b=>b.disabled=busy);
   toolbar.querySelectorAll('button').forEach(b=>b.disabled=busy);
   count.textContent=notes.value.length+' / 1800';
   draftBadge.textContent=!isShared?'Only you':revision&&!dirty?(sharing()?'Shared with partner':'Saved copy'):revision?'Unshared edits':hasContent(page)?'Draft':'New page';
   draftBadge.dataset.shared=String(isShared&&revision>0&&!dirty);
  }
  function persist(){
   const record=hasContent(page)||revision?{page:structuredClone(page),revision,dirty}:null;
   const task=saving.then(()=>bookStorage(role,mine,record));
   lastWrite=task;saving=task.catch(()=>{});return task;
  }
  function changed(retryOnly=false){
   if(!live(rev))return;
   if(date!==dateKey()){rollover();return}
   if(retryOnly!==true)dirty=true;
   if(session){
    try{page=session.read();invalid=false}
    catch(error){invalid=true;report(error);saveState.textContent=error.message;refresh();return}
   }else{page.text=notes.value;page.prompt=Number(prompt.value)}
   refresh();
   status.textContent='';retry.hidden=true;saveState.textContent='Saving…';
   const write=persist();
   write.then(()=>{
    if(!live(rev)||lastWrite!==write)return;
    saveState.textContent=revision&&dirty?'Draft saved. Your partner still sees the last shared version.':hasContent(page)?'Saved on this device.':'Page cleared.';
   },()=>{
    if(!live(rev)||lastWrite!==write)return;
    saveState.textContent='Not saved. Keep this page open and try again.';retry.hidden=false;
   });
  }
  const promptText=el('p',null,'book-prompt-text');
  function showPrompt(){
   promptText.hidden=prompt.value==='0';promptText.textContent=prompts[Number(prompt.value)];
   if(prompt.value!=='0')notes.placeholder='Write your first thought…';
   else notes.placeholder=isShared?'One moment I want to remember with you…':'Something I want to remember…';
  }
  prompt.onchange=()=>{
   showPrompt();changed();notes.focus();
  };
  showPrompt();
  notes.oninput=changed;
  const controls=el('div',null,'book-controls');controls.append(addPhoto,share);
  const pageHead=el('header',null,'book-paper-head'),dateHead=el('div');
  dateHead.append(contributor(role,'My page · '+pretty(date,{weekday:'long'})),el('h2',stamp(date)));pageHead.append(dateHead,draftBadge);
  const promptField=el('label',null,'book-prompt');promptField.append(el('span','Writing prompt'),prompt);
  const writing=el('div',null,'book-writing'),meta=el('div',null,'book-writing-meta');
  meta.append(saveState,count);writing.append(notes,meta,retry);if(!isShared)decorateTypewriter(notes);
  if(revision&&dirty)saveState.textContent='Your partner still sees the last shared version.';
  paper.append(pageHead);
  if(unlinkedDraft&&hasContent(unlinkedDraft.page)&&!hasContent(page)){
   const restore=action('Use unlinked draft',()=>{
    if(!live(rev)||hasContent(page))return;
    session.restore(unlinkedDraft.page);restore.remove();status.textContent='Draft copied. Save & share when ready.';
   });
   paper.append(restore);
  }
  if(isShared){
   controls.replaceChildren(preview);paper.append(session.root,session.options,saveState,retry,controls);
  }else paper.append(promptField,promptText,writing,photos,controls);
  const spread=el('div',null,'book-spread');
  spread.append(paper,peer);content.append(review,spread,warning);refresh();paintPhotos();
  editor={showPeer,refresh,conflict(incoming){
   if(revision>=incoming.revision)return;
   share.disabled=true;
   review.hidden=true;paper.hidden=false;warning.replaceChildren(...pagesOf(incoming.page).map(p=>pageView('Your other device',p)),action('Keep my draft',async()=>{
    revision=incoming.revision;dirty=true;try{await persist()}catch(e){report(e);return}warning.replaceChildren();refresh();
    status.textContent='Draft kept. Save & share to replace your earlier page.';
   }),action('Use the shared version',async()=>{
    if(!confirm('Replace this local draft with the version from your other device?'))return;
    try{await saving;await bookStorage(role,mine,incoming);await load(date)}catch(e){report(e)}
   }));
  }};
 }
 async function pull(){
  if(!sharing()||busy||invalid)return;
  const index=await client.index();
  for(const [id,revision] of Object.entries(index).sort().reverse()){
   if(!sharing()||!visible()||busy||invalid)return;
   const [date,author]=id.split('.'),local=key(date,author);
   const stored=await bookStorage(role,local);
   if((stored?.revision||0)>=revision)continue;
   const incoming=await client.read(id);
   if(!sharing()||!visible()||busy)return;
   await saving;
   const current=await bookStorage(role,local);
   if(!sharing()||!visible()||busy)return;
   if(current?.dirty&&author===role){
    if((current.revision||0)<revision&&active===date&&editor){
     status.textContent='Another device edited this page. Your draft is still here.';
     editor.conflict(incoming);
    }
    continue;
   }
   if((current?.revision||0)>=incoming.revision)continue;
   await bookStorage(role,local,incoming);
   if(active===date&&author!==role)editor?.showPeer(incoming);
   else if(active===date&&author===role)await load(date);
   else if(!active)await showArchive();
   else if(active==='books')await library.refresh();
  }
 }
 function connect(){
  if(stopped)return;
  sync?.stop();editor?.refresh();
  if(sharing())sync=startPartnerForegroundSync(async()=>{
   try{await pull();notice.textContent=''}catch(e){if(sharing()&&visible())notice.textContent='Sync unavailable. Drafts stay on this device. '+(e.message||'Try again.');throw e}
  },{canRun:()=>visible()&&sharing(),minMs:15000});
 }
 const rollover=()=>{
  if(day===dateKey())return;
  if(invalid)return;
  day=dateKey();if(active==='books')library.refresh().catch(report);else if(active)load(day).catch(report);else showArchive().catch(report);
 };
 const timer=setInterval(rollover,1000);
 document.addEventListener('visibilitychange',rollover);
 function stop(){
  if(stopped)return;stopped=true;version++;sync?.stop();clearInterval(timer);
  document.removeEventListener('visibilitychange',rollover);
 }
 (isShared?showShelf():load(day)).then(connect,report);
 return {root,stop};
}
