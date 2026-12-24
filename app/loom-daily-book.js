import {dateKey,pretty} from './model.js';
import {bookStorage} from './storage.js';
import {bookClient,emptyPage,hasContent,prompts,pageId,notebookScope,notebookArchiveMatches} from './loom-book-model.js';
import {pickPhoto,notebookPhoto} from './loom-photo-input.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {floralIcon,backArrow} from './floral-icons.js';

const stamp=day=>pretty(day,{day:'numeric',month:'long',year:'numeric'});
const el=(tag,text,className)=>Object.assign(document.createElement(tag),{textContent:text??'',className:className??''});
const action=(text,fn,cls='quiet')=>Object.assign(el('button',text,cls),{type:'button',onclick:fn});
const opposite=role=>role==='owner'?'partner':'owner';

// Home always opens the shared workspace; the Journal shortcut opens the
// separate, local-only notebook. Neither route publishes a page implicitly.
export function bookCard({openBook,compact=false}){
 const mode=compact?'shared':'private';
 const card=el('section',null,'panel daily-book-card');
 const open=action(mode==='shared'?'Shared notebook':'Private notebook',()=>openBook(mode),'quiet book-launch');
 const mark=el('span',null,'book-launch-icon');mark.append(floralIcon('journal'));
 const copy=el('span',null,'book-launch-copy');
 copy.append(el('span','DAILY NOTEPAD','eyebrow'),el('strong',mode==='shared'?'Shared notebook':'Private notebook'),el('span',mode==='shared'?'A new page together, every day.':'A little room just for you.','muted'));
 open.replaceChildren(mark,copy,floralIcon('next'));
 open.setAttribute('aria-label',mode==='shared'?'Open shared daily notepad':'Open private daily notepad');
 card.append(open);
 return card;
}
export function mountDailyBook({role,getPair,exchange,mode='shared',onBack,onConnect}){
 const pair=getPair(),client=pair&&bookClient(getPair,exchange);
 const scope=notebookScope(mode,pair),isShared=mode==='shared';
 const root=el('section',null,'daily-book daily-book-page'),status=el('p','','book-status'),content=el('div',null,'book-content');
 root.setAttribute('aria-label','Daily notepad');status.setAttribute('role','status');
 const header=el('header',null,'book-heading');
 const back=backArrow(action,onBack,'Back','book-back');header.append(back,el('p','A LITTLE SPACE FOR EVERY DAY','eyebrow'),el('h1',isShared?'Shared notebook':'Private notebook'));
 header.append(el('p',isShared?'A page for the two of you, every day.':'Your own thoughts, memories and little moments.','book-intro'));
 const connection=el('div',null,'book-connection');
 connection.append(el('span',null,'book-connection-dot'),el('span',isShared?(pair?'Visible to your partner when saved':'Not connected · drafts stay here'):'Only on this device'));
 if(isShared&&!pair&&onConnect)connection.append(action('Connect',onConnect,'quiet book-connect-link'));
 const today=action('Today',()=>load(dateKey()).catch(report)),archive=action('Past pages',()=>showArchive().catch(report));
 const tabs=el('nav',null,'book-segment book-time-tabs');tabs.setAttribute('aria-label','Notebook pages');tabs.append(today,archive);
 root.append(header,connection,tabs,status,content);
 let active=dateKey(),version=0,busy=false,day=dateKey(),editor=null,saving=Promise.resolve(),sync,stopped=false;
 const key=(day,author)=>scope+':'+pageId(day,author);
 const sharing=()=>isShared&&Boolean(pair)&&getPair()?.slot===scope;
 const live=rev=>rev===version&&!stopped&&root.isConnected;
 const visible=()=>!stopped&&root.isConnected;
 const report=error=>{if(!stopped)status.textContent=error.message||'Could not update the book.'};
 function tabState(isToday){
  today.setAttribute('aria-pressed',String(isToday));archive.setAttribute('aria-pressed',String(!isToday));
 }
 function pageView(title,page){
  const article=el('article',null,'book-paper');
  article.append(el('p',title,'eyebrow'));
  if(page.prompt)article.append(el('h3',prompts[page.prompt]));
  article.append(el('p',page.text,'book-text'));
  for(const photo of page.photos)article.append(Object.assign(el('img'),{src:photo,alt:'Notebook photo'}));
  return article;
 }
 async function showArchive(){
  active=null;editor=null;const rev=++version;
  tabState(false);content.replaceChildren();status.textContent='';
  await saving;
  const ids=await bookStorage(role);
  if(!live(rev))return;
  const groups=new Map();
  for(const id of ids){
   const [link,when]=id.split(':');
   if(when.slice(0,10)>dateKey()||(link===scope&&when.slice(0,10)===dateKey())||!notebookArchiveMatches(mode,link))continue;
   groups.set(link+':'+when.slice(0,10),{link,date:when.slice(0,10)});
  }
  if(!groups.size)content.append(el('p','Your finished pages will live here after midnight.','book-empty'));
  for(const {link,date} of [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date))){
   const entry=el('details',null,'book-entry');
   entry.append(el('summary',stamp(date)+(link===scope||mode==='private'?'':(link===notebookScope('shared',null)?' · Unlinked draft':' · Earlier connection'))));
   entry.ontoggle=async()=>{
    if(!entry.open||entry.children.length>1)return;
    for(const author of mode==='private'?[role]:[role,opposite(role)]){
     const stored=await bookStorage(role,link+':'+pageId(date,author));
     if(stored)entry.append(pageView(author===role?'Me':'Partner',stored.page));
    }
   };
   content.append(entry);
  }
 }
 async function load(date){
  active=date;editor=null;const rev=++version;
  tabState(true);status.textContent='';content.replaceChildren();
  await saving;
  if(!live(rev))return;
  const mine=key(date,role),other=key(date,opposite(role));
  const [stored,theirs,unlinkedDraft]=await Promise.all([bookStorage(role,mine),isShared&&pair?bookStorage(role,other):null,isShared&&pair?bookStorage(role,notebookScope('shared',null)+':'+pageId(date,role)):null]);
  if(!live(rev))return;
  let revision=stored?.revision||0,dirty=stored?.dirty||false;
  const page=stored?.page||emptyPage(),paper=el('article',null,'book-paper book-editor');
  const prompt=el('select');prompt.setAttribute('aria-label','Writing template');
  prompts.forEach((text,i)=>prompt.append(new Option(text,i)));
  prompt.value=String(page.prompt);
  const notes=Object.assign(el('textarea'),{rows:8,maxLength:1800,value:page.text,placeholder:'Start anywhere. What’s on your mind today?'});
  notes.setAttribute('aria-label','My daily note');
  const photos=el('div',null,'book-photos'),peer=el('div',null,'book-peer');
  const count=el('span','','book-count'),draftBadge=el('span','','book-draft-badge');
  function showPeer(row){
   if(!isShared||!pair){peer.hidden=true;return}
   peer.hidden=false;
   if(row){peer.replaceChildren(pageView('From your partner',row.page));return}
   const empty=el('div',null,'book-peer-empty');empty.append(el('p','FROM YOUR PARTNER','eyebrow'),el('p','Their page will appear here once they share it.','muted'));peer.replaceChildren(empty);
  }
  showPeer(theirs);
  const share=action('Save & share',async()=>{
   if(!sharing()||!live(rev)||date!==dateKey()||busy||!hasContent(page)||warning.childElementCount)return;
   busy=true;refresh();
   const snapshot=structuredClone(page);
   try{
    await saving;
    const next=await client.write(date,revision,snapshot);
    revision=next;
    dirty=JSON.stringify(snapshot)!==JSON.stringify(page);
    await persist();
    if(live(rev))status.textContent=dirty?'Previous edit shared. New changes remain a draft.':'Page saved and shared.';
   }catch(e){if(live(rev))status.textContent='Could not share. Your draft stays on this device. '+(e.message||'Try again.')}
   finally{busy=false;refresh()}
  },'primary');
  const addPhoto=action('Add photo',()=>pickPhoto(source=>{
   if(!live(rev)||dateKey()!==date||page.photos.length>=2)return;
   page.photos.push(notebookPhoto(source));changed();paintPhotos();
  },report));
  function paintPhotos(){
   photos.replaceChildren();
   page.photos.forEach((src,i)=>{
    const figure=el('figure');figure.append(Object.assign(el('img'),{src,alt:'Photo '+(i+1)}),
     action('Remove',()=>{page.photos.splice(i,1);changed();paintPhotos()}));photos.append(figure);
   });
   addPhoto.disabled=page.photos.length>=2;
  }
  function refresh(){
   share.hidden=!isShared;share.disabled=!sharing()||busy||!hasContent(page)||!dirty;
   share.textContent=busy?'Saving…':!pair?'Connect to share':revision&&!dirty?'Saved & shared':revision?'Save & share changes':'Save & share';
   today.disabled=archive.disabled=busy;
   count.textContent=notes.value.length+' / 1800';draftBadge.textContent=mode==='private'?'Only you':revision&&!dirty?'Shared with partner':'Draft on device';
  }
  function persist(){
   const record=hasContent(page)||revision?{page:structuredClone(page),revision,dirty}:null;
   const task=saving.then(()=>bookStorage(role,mine,record));
   saving=task.catch(report);return task;
  }
  function changed(){
   if(!live(rev))return;
   if(date!==dateKey()){rollover();return}
   dirty=true;page.text=notes.value;page.prompt=Number(prompt.value);refresh();
   status.textContent='Saving…';
   persist().then(()=>{if(live(rev))status.textContent='Saved on this device.'},report);
  }
  prompt.onchange=()=>{
   if(!notes.value.trim()&&prompt.value!=='0')notes.value='1. \n2. \n3. ';
   changed();notes.focus();
  };
  notes.oninput=changed;
  const controls=el('div',null,'book-controls');controls.append(addPhoto,share);
  const pageHead=el('header',null,'book-paper-head'),dateHead=el('div');
  dateHead.append(el('p','TODAY’S PAGE','eyebrow'),el('h2',stamp(date)));pageHead.append(dateHead,draftBadge);
  const promptField=el('label',null,'book-prompt');promptField.append(el('span','Writing prompt'),prompt);
  const writing=el('div',null,'book-writing');writing.append(notes,count);
  if(unlinkedDraft&&hasContent(unlinkedDraft.page)&&!hasContent(page)){
   const restore=action('Use unlinked draft',()=>{
    if(!live(rev)||hasContent(page))return;
    const draft=structuredClone(unlinkedDraft.page);notes.value=draft.text;prompt.value=String(draft.prompt);page.photos=draft.photos;
    changed();paintPhotos();restore.remove();status.textContent='Draft copied. Save & share when ready.';
   });
   paper.append(pageHead,restore,promptField,writing,photos,controls);
  }else paper.append(pageHead,promptField,writing,photos,controls);
  content.append(paper,peer);refresh();paintPhotos();
  const warning=el('div',null,'stack');content.append(warning);
  editor={showPeer,refresh,conflict(incoming){
   if(revision>=incoming.revision)return;
   share.disabled=true;
   warning.replaceChildren(pageView('Your other device',incoming.page),action('Keep my draft',async()=>{
    revision=incoming.revision;dirty=true;await persist();warning.replaceChildren();refresh();
    status.textContent='Draft kept. Save & share to replace your earlier page.';
   }),action('Use the shared version',async()=>{
    if(!confirm('Replace this local draft with the version from your other device?'))return;
    await saving;await bookStorage(role,mine,incoming);await load(date);
   }));
  }};
 }
 async function pull(){
  if(!sharing()||busy)return;
  const index=await client.index();
  for(const [id,revision] of Object.entries(index).sort().reverse()){
   if(!sharing()||!visible()||busy)return;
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
  }
 }
 function connect(){
  sync?.stop();editor?.refresh();
  if(sharing())sync=startPartnerForegroundSync(async()=>{
   try{await pull()}catch(e){if(sharing()&&visible())status.textContent='Sync unavailable. Drafts stay on this device. '+(e.message||'Try again.');throw e}
  },{canRun:()=>visible()&&sharing(),minMs:15000});
 }
 const rollover=()=>{
  if(day===dateKey())return;
  day=dateKey();if(active)load(day).catch(report);else showArchive().catch(report);
 };
 const timer=setInterval(rollover,1000);
 document.addEventListener('visibilitychange',rollover);
 function stop(){
  if(stopped)return;stopped=true;version++;sync?.stop();clearInterval(timer);
  document.removeEventListener('visibilitychange',rollover);
 }
 load(day).then(connect,report);
 return {root,stop};
}
