import {openWhenThemes,pairedMemoryMoments,validateMoment} from './loom-connected-moment-model.js';
import {createNudgeReceiver,createNudgeSheet,recentPartnerNudge} from './loom-widget-nudge.js';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const scopePattern=/^(owner|partner):[A-Za-z0-9_-]{22}$/u;
const safeId=x=>typeof x==='string'&&idPattern.test(x);
export function createConnectedMomentsStore(factory=globalThis.indexedDB){
 let opening;
 function db(){
  if(opening)return opening;
  opening=new Promise((ok,no)=>{
   if(!factory){no(Error('Device storage is unavailable.'));return}
   const open=factory.open('loom-private-connected-moments',1);
   open.onupgradeneeded=()=>{open.result.createObjectStore('moments',{keyPath:['scope','id']}).createIndex('scope','scope')};
   open.onsuccess=()=>ok(open.result);open.onerror=()=>no(open.error);
  });
  opening.catch(()=>opening=null);
  return opening;
 }
 async function run(mode,fn){
  const connection=await db();
  return new Promise((ok,no)=>{
   const tx=connection.transaction('moments',mode);let value;
   tx.oncomplete=()=>ok(value);tx.onabort=()=>no(tx.error||Error('Could not save this moment.'));
   fn(tx.objectStore('moments'),x=>value=x);
  });
 }
 return {
  list(scope){
   if(!scopePattern.test(scope))return Promise.resolve([]);
   return run('readonly',(table,done)=>{const get=table.index('scope').getAll(scope);get.onsuccess=()=>done(get.result.sort((a,b)=>b.createdAt-a.createdAt));});
  },
  save(scope,row){
   if(!scopePattern.test(scope)||!safeId(row?.id)||!['sent','received'].includes(row.direction)||
     !Number.isSafeInteger(row.createdAt)||row.createdAt<=0||row.createdAt>Date.now()+86_400_000)
    return Promise.reject(Error('This moment no longer belongs to your connection.'));
   const clean={scope,id:row.id,kind:row.kind,data:validateMoment(row.kind,row.data),direction:row.direction,createdAt:row.createdAt};
   return run('readwrite',(table,done)=>{
    const get=table.get([scope,clean.id]);get.onsuccess=()=>{if(!get.result)table.add(clean);done(!get.result);};
   });
  },
  opened(scope,id){
   if(!scopePattern.test(scope)||!safeId(id))return Promise.reject(Error('This moment is unavailable.'));
   return run('readwrite',(table,done)=>{
    const get=table.get([scope,id]);get.onsuccess=()=>{const row=get.result;if(row?.kind==='open-when'&&row.direction==='received')table.put({...row,opened:true});done();};
   });
  },
 };
}
export function createConnectedMoments({client,scopeNow,store=createConnectedMomentsStore()}){
 let flight=null;
 const expect=scope=>{if(!scope||scope!==scopeNow())throw Error('Your partner connection changed. Open Memories again.');return scope;};
 async function pull(){
  const scope=scopeNow();if(!scope)return [];
  if(flight?.scope===scope)return flight.task;
  const task=(async()=>{
   const rows=await client.receiveMoments();expect(scope);
   for(const row of rows){
    await store.save(expect(scope),row);expect(scope);
    try{await client.ackMoment(row.id)}catch{}
   }
   return store.list(expect(scope));
  })();
  flight={scope,task};try{return await task}finally{if(flight?.task===task)flight=null}
 }
 return {pull,list:()=>store.list(scopeNow()),opened:id=>store.opened(expect(scopeNow()),id),
   async send(kind,data,id=crypto.randomUUID()){
    const scope=expect(scopeNow()),row=await client.sendMoment({kind,data,id});
    try{await store.save(expect(scope),row);}
    catch(error){throw Object.assign(Error('Sent to your partner, but Loom could not keep a copy here.'),{momentSent:true});}
    return row;
   },
 };
}
export function renderConnectedMoments({doc=document,moments,events,media,onPhoto,onChanged,canSend,role,displayedNudges=new Set()}){
 let selected=null,working=false,nudgeSheet=null;const urls=[];
 const el=(tag,label='',cls='')=>{const n=doc.createElement(tag);n.textContent=label;n.className=cls;return n};
 const action=(label,run,cls='quiet')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',run);return b};
 const root=el('section','','loom-connected-moments'),header=el('h2','Little moments'),status=el('p','','muted');
 status.setAttribute('role','status');root.append(header);
 function set(message){status.textContent=message}
 const openWhen=action('Write an Open When note',()=>showEditor());
 const nudge=action('Send "Thinking of you"',openNudge);
 function openNudge(){
  if(working||selected||nudgeSheet||!canSend()||!root.isConnected)return false;
  const nudgeId=crypto.randomUUID();
  nudgeSheet=createNudgeSheet({doc,canSend,send:()=>moments.send('nudge',{},nudgeId),onSent:set,onClose:()=>{
   nudgeSheet=null;
   if(nudge.isConnected)nudge.focus({preventScroll:true});
  }});
  root.append(nudgeSheet.dialog);nudgeSheet.open();return true;
 }
 root.append(openWhen,nudge,status);
 function showEditor(){
  if(selected||!canSend())return;
  const d=el('dialog','','loom-connected-envelope');d.setAttribute('aria-label','Write an Open When note');
  const options=el('select');options.setAttribute('aria-label','Open When theme');
  for(const [key,text] of Object.entries(openWhenThemes)){const o=el('option',text);o.value=key;options.append(o);}
  const note=el('textarea');note.maxLength=420;note.rows=5;note.placeholder='Write something just for them';note.setAttribute('aria-label','Note');
  const error=el('p','','muted');error.setAttribute('role','status');
  const send=action('Seal and send',async()=>{
   if(!canSend()||working)return;
   working=true;send.disabled=true;
   try{await moments.send('open-when',{theme:options.value,note:note.value});d.close();onChanged?.();}
   catch(e){error.textContent=e.message;if(e.momentSent){d.close();set(e.message);onChanged?.();}}
   finally{working=false;send.disabled=false;}
  },'primary');
  d.addEventListener('cancel',event=>{if(working)event.preventDefault()});
  d.addEventListener('close',()=>{d.remove();selected=null},{once:true});
  d.append(el('h3','Open When'),options,note,error,send,action('Cancel',()=>{if(!working)d.close()}));root.append(d);selected=d;d.showModal();
 }
 function showEnvelope(event){
  if(selected)return;
  const d=el('dialog','','loom-connected-envelope');d.setAttribute('aria-label','Open your note');
  d.append(el('h3',openWhenThemes[event.data.theme]),el('p',event.data.note,'loom-connected-note'),action('Close',()=>d.close()));
  d.addEventListener('close',()=>{d.remove();selected=null;onChanged?.()},{once:true});
  root.append(d);selected=d;d.showModal();
  if(event.direction==='received'&&!event.opened)moments.opened(event.id).catch(()=>{});
 }
 const paired=pairedMemoryMoments(media,events);
 if(paired.length){
  root.append(el('h3','Two sides of the same moment'));
  for(const {original,reply} of paired.slice(0,8)){
   const pair=el('div','','loom-connected-pair');
   for(const row of [original,reply]){
    const label=row.direction==='sent'?'Your photo':'Their photo',b=action(label,()=>onPhoto(row),'loom-connected-print'),img=el('img');
    img.src=URL.createObjectURL(row.blob);urls.push(img.src);img.alt=label;img.loading='lazy';
    b.prepend(img);pair.append(b);
   }
   root.append(pair);
  }
 }
 const notes=events.filter(x=>x.kind==='open-when').slice(0,12);
 if(notes.length){root.append(el('h3','Open When'));for(const event of notes){
  const text=openWhenThemes[event.data.theme];
  root.append(action((event.direction==='sent'?'Sent: ':event.opened?'':'✉  ')+text,()=>showEnvelope(event),'loom-connected-note-preview'));
 }}
 const last=recentPartnerNudge(events);
 if(last){
  const animate=!displayedNudges.has(last.id);
  displayedNudges.add(last.id);
  root.append(createNudgeReceiver({doc,role,animate}));
 }
 return {root,openNudge,modalOpen:()=>Boolean(selected?.open||nudgeSheet?.dialog.open),
  close(){if(nudgeSheet?.dialog.open)nudgeSheet.close();else if(!working&&selected?.open)selected.close();return true},
  stop(){nudgeSheet?.stop();if(selected?.open)selected.close();urls.forEach(URL.revokeObjectURL);}};
}
