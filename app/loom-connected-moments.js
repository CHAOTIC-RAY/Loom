import {enclosureMaxBytes,validateEnclosureEnvelope} from './loom-open-when-enclosure.js';
import {mountPartnerMemoryEditor} from './loom-partner-memory-editor.js';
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
  clear(){return run('readwrite',(table,done)=>{table.clear();done();});},
  list(scope){
   if(!scopePattern.test(scope))return Promise.resolve([]);
   return run('readonly',(table,done)=>{const get=table.index('scope').getAll(scope);get.onsuccess=()=>done(get.result.sort((a,b)=>b.createdAt-a.createdAt));});
  },
  save(scope,row){
   if(!scopePattern.test(scope)||!safeId(row?.id)||!['sent','received'].includes(row.direction)||
     !Number.isSafeInteger(row.createdAt)||row.createdAt<=0||row.createdAt>Date.now()+86_400_000)
    return Promise.reject(Error('This moment no longer belongs to your connection.'));
   const clean={scope,id:row.id,kind:row.kind,direction:row.direction,createdAt:row.createdAt};
   if(row.envelope){
    if(row.kind!=='open-when'||!Object.hasOwn(openWhenThemes,row.theme))throw Error('This sealed note is unsupported.');
    validateEnclosureEnvelope(row.envelope);
    clean.theme=row.theme;clean.envelope={iv:row.envelope.iv,ciphertext:row.envelope.ciphertext};
   }else clean.data=validateMoment(row.kind,row.data);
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
   if(client.receiveEnclosures){
    for(const row of await client.receiveEnclosures()){
     await store.save(expect(scope),row);expect(scope);
     try{await client.ackEnclosure(row.id)}catch{}
    }
   }
   return store.list(expect(scope));
  })();
  flight={scope,task};try{return await task}finally{if(flight?.task===task)flight=null}
 }
 return {pull,list:()=>store.list(scopeNow()),opened:id=>store.opened(expect(scopeNow()),id),
   prepareEnclosure:data=>client.prepareEnclosure(crypto.randomUUID(),data),
   async sendEnclosure(draft){
    const scope=expect(scopeNow()),row=await client.sendEnclosure(draft);
    try{await store.save(expect(scope),row);}
    catch(error){throw Object.assign(Error('Sent to your partner, but Loom could not keep a copy here.'),{momentSent:true});}
    return row;
   },
   async openEnclosure(event){const scope=expect(scopeNow()),data=await client.openEnclosure(event);expect(scope);return data;},
   async send(kind,data,id=crypto.randomUUID()){
    const scope=expect(scopeNow()),row=await client.sendMoment({kind,data,id});
    try{await store.save(expect(scope),row);}
    catch(error){throw Object.assign(Error('Sent to your partner, but Loom could not keep a copy here.'),{momentSent:true});}
    return row;
   },
 };
}
export function renderConnectedMoments({doc=document,moments,events,media,onPhoto,onChanged,canSend,role,displayedNudges=new Set(),stickers=[]}){
 let selected=null,working=false,nudgeSheet=null,editorCleanup=null;const urls=[];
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
  const form=el('div','','loom-connected-form'),attachmentMount=el('div');
  const options=el('select');options.setAttribute('aria-label','Open When theme');
  for(const [key,text] of Object.entries(openWhenThemes)){const o=el('option',text);o.value=key;options.append(o);}
  const note=el('textarea');note.maxLength=420;note.rows=5;note.placeholder='Write something just for them';note.setAttribute('aria-label','Note');
  const error=el('p','','muted');error.setAttribute('role','status');
  const attach=el('div','','loom-connected-attachment-actions'),preview=el('div','','loom-connected-attachment-preview');
  let attachment=null,draft=null,previewUrl;
  function clearPreview(){
   if(previewUrl)URL.revokeObjectURL(previewUrl);
   previewUrl=undefined;preview.replaceChildren();
  }
  function showPreview(){
   clearPreview();
   if(!attachment)return;
   const img=el('img');img.alt=attachment.kind==='doodle'?'Doodle to seal':'Photo to seal';
   previewUrl=URL.createObjectURL(attachment.blob);img.src=previewUrl;
   const clear=action('Remove attachment',()=>{if(working||draft)return;attachment=null;showPreview();});
   clear.disabled=Boolean(draft);preview.append(img,clear);
  }
  function attachDraft(kind){
   if(working||draft||editorCleanup||!canSend())return;
   form.hidden=true;error.textContent='';
   try{
    editorCleanup=mountPartnerMemoryEditor({mount:attachmentMount,stickers,attachmentMode:kind,
     attachmentLimit:enclosureMaxBytes,onBack:()=>{
      editorCleanup?.();editorCleanup=null;form.hidden=false;d.querySelector('textarea')?.focus();
     },onSend:async blob=>{
      if(!d.open||!canSend())throw Error('This connection is no longer available.');
      attachment={kind,blob};
      editorCleanup?.();editorCleanup=null;form.hidden=false;showPreview();note.focus();
     }});
   }catch(e){form.hidden=false;error.textContent=e.message;}
  }
  const addPhoto=action('Attach a photo',()=>attachDraft('photo'));
  const addDoodle=action('Draw a doodle',()=>attachDraft('doodle'));
  attach.append(addPhoto,addDoodle);
  const send=action('Seal and send',async()=>{
   if(!canSend()||working||editorCleanup)return;
   working=true;send.disabled=true;error.textContent='';
   options.disabled=note.disabled=addPhoto.disabled=addDoodle.disabled=true;
   try{
    if(attachment){
     if(!draft)draft=await moments.prepareEnclosure({theme:options.value,note:note.value,attachment});
     await moments.sendEnclosure(draft);
    }else await moments.send('open-when',{theme:options.value,note:note.value});
    if(d.open){d.close();onChanged?.();}
   }catch(e){
    error.textContent=e.message+(draft&&!e.momentSent?' Retry to send the same sealed envelope.':'');
    if(e.momentSent&&d.open){d.close();set(e.message);onChanged?.();}
   }finally{
    working=false;send.disabled=false;
    options.disabled=note.disabled=addPhoto.disabled=addDoodle.disabled=Boolean(draft);
    preview.querySelector('button')?.toggleAttribute('disabled',Boolean(draft));
   }
  },'primary');
  d.addEventListener('cancel',event=>{if(working)event.preventDefault()});
  d.addEventListener('close',()=>{editorCleanup?.();editorCleanup=null;clearPreview();attachment=null;draft=null;d.remove();selected=null},{once:true});
  form.append(options,note,attach,preview,el('p','The note and attachment stay hidden until they open the card.','muted'),error,send,action('Cancel',()=>{if(!working)d.close()}));
  d.append(el('h3','Open When'),form,attachmentMount);root.append(d);selected=d;d.showModal();
 }
 function showEnvelope(event){
  if(selected||!canSend())return;
  const d=el('dialog','','loom-connected-envelope');d.setAttribute('aria-label','Open your note');
  const body=el('div'),theme=event.theme??event.data?.theme,close=action('Close',()=>d.close());
  let url;
  function reveal(data){
   if(!d.open||selected!==d||!canSend())return;
   body.replaceChildren(el('p',data.note,'loom-connected-note'));
   if(data.attachment){
    const art=el('img','','loom-sealed-enclosure-photo');art.alt=data.attachment.kind==='doodle'?'A doodle sealed with this note':'A photo sealed with this note';
    url=URL.createObjectURL(data.attachment.blob);art.src=url;body.append(art);
   }
   if(event.direction==='received'&&!event.opened)moments.opened(event.id).catch(()=>{});
  }
  d.append(el('h3',openWhenThemes[theme]),body,close);
  d.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);d.remove();selected=null;onChanged?.()},{once:true});
  root.append(d);selected=d;d.showModal();
  if(event.envelope){
   body.append(el('p','Opening your sealed note…','muted'));
   void moments.openEnclosure(event).then(reveal).catch(e=>{
    if(d.open&&selected===d)body.replaceChildren(el('p',e.message,'muted'));
   });
  }else reveal(event.data);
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
  const text=openWhenThemes[event.theme??event.data?.theme];
  root.append(action((event.direction==='sent'?'Sent: ':event.opened?'':event.envelope?'Sealed: ':'✉  ')+text,()=>showEnvelope(event),'loom-connected-note-preview'));
 }}
 const last=recentPartnerNudge(events);
 if(last){
  const animate=!displayedNudges.has(last.id);
  displayedNudges.add(last.id);
  root.append(createNudgeReceiver({doc,role,animate}));
 }
 return {root,openNudge,modalOpen:()=>Boolean(selected?.open||nudgeSheet?.dialog.open),
  close(){if(nudgeSheet?.dialog.open)nudgeSheet.close();else if(editorCleanup){if(!editorCleanup.handleBack?.()){editorCleanup();editorCleanup=null;selected?.querySelector('.loom-connected-form')?.removeAttribute('hidden');selected?.querySelector('textarea')?.focus();}}else if(!working&&selected?.open)selected.close();return true},
  stop(){nudgeSheet?.stop();editorCleanup?.();editorCleanup=null;if(selected?.open)selected.close();urls.forEach(URL.revokeObjectURL);}};
}
