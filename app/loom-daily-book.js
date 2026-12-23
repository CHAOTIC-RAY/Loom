import {dateKey,pretty} from './model.js';
import {bookStorage} from './storage.js';
import {bookClient,emptyPage,hasContent,prompts,pageId} from './loom-book-model.js';
import {pickPhoto,notebookPhoto} from './loom-photo-input.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {floralIcon} from './floral-icons.js';

const stamp=day=>pretty(day,{day:'numeric',month:'long',year:'numeric'});
const el=(tag,text,className)=>Object.assign(document.createElement(tag),{textContent:text??'',className:className??''});
const action=(text,fn,cls='quiet')=>Object.assign(el('button',text,cls),{type:'button',onclick:fn});
const preference=role=>'loom-shared-book-v1:'+role;
const enabled=(role,pair)=>Boolean(pair&&localStorage.getItem(preference(role))===pair.slot);
const opposite=role=>role==='owner'?'partner':'owner';

export function bookCard({role,getPair,exchange,openSheet,compact=false}){
 const card=el('section',null,'panel daily-book-card');
 const icon=floralIcon('journal');
 const open=action('Daily notepad',()=>openBook({role,getPair,exchange,openSheet}),'quiet book-launch');
 open.prepend(icon);open.append(floralIcon('next'));
 card.append(open);
 if(!compact)card.append(el('p','A fresh page every midnight. Add photos, share with your partner or revisit the book.','muted'));
 return card;
}
function openBook({role,getPair,exchange,openSheet}){
 const pair=getPair(),scope=pair?.slot||'personal',client=pair&&bookClient(getPair,exchange);
 const root=el('section',null,'daily-book stack'),status=el('p','','muted'),content=el('div',null,'stack');
 status.setAttribute('role','status');
 const toggle=el('input');toggle.type='checkbox';toggle.setAttribute('role','switch');
 toggle.disabled=!pair;toggle.checked=enabled(role,pair);
 const label=el('label',null,'choice');label.append(toggle,el('strong','Shared journal'));
 const help=el('p',pair?'Only pages you choose to share go to your partner. Private journal entries stay private. Switching off stops new exchanges. Saved copies stay in the book.':'Connect in Partner sharing to share a page. You can write privately here anytime.','muted');
 const today=action('Today',()=>load(dateKey())),archive=action('The book',showArchive);
 const tabs=el('div',null,'chips');tabs.append(today,archive);
 root.append(label,help,tabs,status,content);
 openSheet('OUR NOTEBOOK','Daily notepad',root);
 const dialog=root.closest('dialog');
 let active=dateKey(),version=0,busy=false,day=dateKey(),editor=null,saving=Promise.resolve(),sync;
 const key=(day,author)=>scope+':'+pageId(day,author);
 const sharing=()=>toggle.checked&&enabled(role,pair)&&getPair()?.slot===scope;
 const live=rev=>rev===version&&root.isConnected&&dialog.open;
 const report=error=>{status.textContent=error.message||'Could not update the book.'};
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
   if(when.slice(0,10)>=dateKey())continue;
   groups.set(link+':'+when.slice(0,10),{link,date:when.slice(0,10)});
  }
  if(!groups.size)content.append(el('p','Saved pages appear here after midnight.','muted'));
  for(const {link,date} of [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date))){
   const entry=el('details',null,'book-entry');
   entry.append(el('summary',stamp(date)+(link===scope?'':link==='personal'?' · Private':' · Earlier connection')));
   entry.ontoggle=async()=>{
    if(!entry.open||entry.children.length>1)return;
    for(const author of [role,opposite(role)]){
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
  const mine=key(date,role),other=key(date,opposite(role));
  const [stored,theirs]=await Promise.all([bookStorage(role,mine),bookStorage(role,other)]);
  if(!live(rev))return;
  let revision=stored?.revision||0,dirty=stored?.dirty||false;
  const page=stored?.page||emptyPage(),paper=el('div',null,'book-paper stack');
  const prompt=el('select');prompt.setAttribute('aria-label','Writing template');
  prompts.forEach((text,i)=>prompt.append(new Option(text,i)));
  prompt.value=String(page.prompt);
  const notes=Object.assign(el('textarea'),{rows:5,maxLength:1800,value:page.text,placeholder:'A few words about today…'});
  notes.setAttribute('aria-label','My daily note');
  const photos=el('div',null,'book-photos'),peer=el('div');
  function showPeer(row){peer.replaceChildren(...(row?[pageView('Partner',row.page)]:[]))}
  showPeer(theirs);
  const share=action('Share page',async()=>{
   if(!sharing()||!live(rev)||date!==dateKey()||busy||!hasContent(page)||warning.childElementCount)return;
   busy=true;refresh();
   const snapshot=structuredClone(page);
   try{
    const next=await client.write(date,revision,snapshot);
    revision=next;
    dirty=JSON.stringify(snapshot)!==JSON.stringify(page);
    await persist();
    if(live(rev))status.textContent=dirty?'Previous edit shared. New changes are private.':'Page shared.';
   }catch(e){if(live(rev))report(e)}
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
   share.hidden=!sharing();share.disabled=busy||!hasContent(page)||!dirty;
   share.textContent=busy?'Sharing…':revision&&!dirty?'Shared':revision?'Share changes':'Share page';
   today.disabled=archive.disabled=busy;toggle.disabled=!pair||busy;
  }
  function persist(){
   const record=hasContent(page)||revision?{page:structuredClone(page),revision,dirty}:null;
   const task=saving.then(()=>bookStorage(role,mine,record));
   saving=task.catch(report);return task;
  }
  function changed(){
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
  const controls=el('div',null,'toolbar');controls.append(addPhoto,share);
  paper.append(el('p',stamp(date),'eyebrow'),prompt,notes,photos,controls);
  content.append(paper,peer);refresh();paintPhotos();
  const warning=el('div',null,'stack');content.append(warning);
  editor={showPeer,refresh,conflict(incoming){
   if(revision>=incoming.revision)return;
   share.disabled=true;
   warning.replaceChildren(pageView('Your other device',incoming.page),action('Keep my draft',async()=>{
    revision=incoming.revision;dirty=true;await persist();warning.replaceChildren();refresh();
    status.textContent='Draft kept. Share changes to replace your earlier page.';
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
   if(!sharing()||!root.isConnected||busy)return;
   const [date,author]=id.split('.'),local=key(date,author);
   const stored=await bookStorage(role,local);
   if((stored?.revision||0)>=revision)continue;
   const incoming=await client.read(id);
   if(!sharing()||!root.isConnected||busy)return;
   await saving;
   const current=await bookStorage(role,local);
   if(!sharing()||!root.isConnected||busy)return;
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
   try{await pull()}catch(e){if(sharing())report(e);throw e}
  },{canRun:()=>root.isConnected&&dialog.open&&sharing(),minMs:15000});
 }
 toggle.onchange=()=>{
  if(toggle.checked)localStorage.setItem(preference(role),scope);else localStorage.removeItem(preference(role));
  status.textContent=toggle.checked?'Review your page and tap Share page when ready.':'Sharing is off.';
  connect();
 };
 const rollover=()=>{
  if(day===dateKey())return;
  day=dateKey();if(active)load(day).catch(report);else showArchive().catch(report);
 };
 const timer=setInterval(rollover,1000);
 document.addEventListener('visibilitychange',rollover);
 function stop(){
  version++;sync?.stop();clearInterval(timer);
  document.removeEventListener('visibilitychange',rollover);
  dialog.removeEventListener('close',stop);dialog.removeEventListener('loom:switch-sheet',stop);
 }
 dialog.addEventListener('close',stop);dialog.addEventListener('loom:switch-sheet',stop);
 load(day).then(connect,report);
}
