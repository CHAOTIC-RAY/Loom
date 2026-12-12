import {memoryScope,validateMemoryJPEG,createPartnerMemoryStore} from './loom-partner-memory-store.js';
import {validateMemoryClip} from './loom-partner-memory-clip.js';
function prefRead(storage,key){try{return storage?.getItem(key)==='on'}catch{return false}}
function prefWrite(storage,key,value){try{if(value)storage.setItem(key,'on');else storage.removeItem(key);return true}catch{return false}}
const widgetKey=scope=>'loom-private-memory-hide-widget:'+scope;
const syncKey=scope=>'loom-private-memory-sync:'+scope;
export async function memoryThumbnail(blob,doc=document,isClip=false){
 await validateMemoryJPEG(blob);
 const image=await createImageBitmap(blob);
 try{
  if(image.width>2000||image.height>2000)throw Error('Photo dimensions are too large.');
  const scale=Math.min(1,384/Math.max(image.width,image.height));
  const canvas=doc.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});ctx.drawImage(image,0,0,canvas.width,canvas.height);
  if(isClip){const x=canvas.width/2,y=canvas.height/2,r=Math.min(x,y)*0.3;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle='#17121bcc';ctx.fill();ctx.beginPath();ctx.moveTo(x-r*.23,y-r*.46);ctx.lineTo(x+r*.45,y);ctx.lineTo(x-r*.23,y+r*.46);ctx.closePath();ctx.fillStyle='#ffffff';ctx.fill()}
  return canvas.toDataURL('image/jpeg',0.72).split(',')[1]||'';
 }finally{image.close()}
}
export function createPartnerMemorySync({role,getPair,client,store=createPartnerMemoryStore(),native=globalThis.LoomAndroid,storage=globalThis.localStorage,toThumbnail=memoryThumbnail,canPlayClips=()=>Boolean(globalThis.document?.createElement('video').canPlayType('video/webm;codecs=vp8'))}){
 const scopeNow=()=>memoryScope(role,getPair());
 let activeSync=null,lastWidgetPhoto=null;
 const current=scope=>{if(!scope||scopeNow()!==scope)throw Error('Your partner connection changed. Reopen Memories.');return scope};
 function clearWidget(){lastWidgetPhoto=null;try{native?.setPartnerMemoryWidgetPhoto?.('')}catch{}}
 async function updateWidget(scope,rows){
  if(scopeNow()!==scope||!native?.partnerMemoryWidgetInstalled?.()||prefRead(storage,widgetKey(scope))){clearWidget();return}
  const latest=rows.find(row=>row.direction==='received');
  if(!latest){clearWidget();return}
  const version=scope+':'+latest.id;
  if(lastWidgetPhoto===version)return;
  try{
   const thumb=await toThumbnail(latest.blob,globalThis.document,latest.kind==='clip');
   if(scopeNow()===scope&&!prefRead(storage,widgetKey(scope))&&native.setPartnerMemoryWidgetPhoto(thumb)!==false)lastWidgetPhoto=version;
  }catch{if(scopeNow()===scope)clearWidget()}
 }
 async function pull(){
  const scope=scopeNow();
  if(!scope){clearWidget();return {ready:false,enabled:false,partnerEnabled:false,rows:[]}}
  if(activeSync?.scope===scope)return activeSync.promise;
  const promise=(async()=>{
   let state;
   try{state=await client.status()}catch(error){
    if(error?.status===404||error?.status===410){clearWidget();prefWrite(storage,syncKey(scope),false)}
    throw error;
   }
   current(scope);prefWrite(storage,syncKey(scope),state.enabled);
   if(state.ready){
    async function saveAndAcknowledge(incoming){
     for(const memory of incoming){
      current(scope);
      await store.save(scope,memory);
      current(scope);
      // Never acknowledge until the local IndexedDB transaction has committed.
      try{await client.ack(memory.id,memory.kind)}catch{}
     }
    }
    await saveAndAcknowledge(await client.receive({limit:4}));
    // A pre-clip relay or browser without VP8 must not break ordinary photos.
    if(canPlayClips())try{await saveAndAcknowledge(await client.receive({limit:2,kind:'clip'}))}catch{current(scope)}
   }
   const rows=await store.list(current(scope));current(scope);
   if(state.ready)await updateWidget(scope,rows);else clearWidget();
   return {...state,rows};
  })();
  activeSync={scope,promise};
  try{return await promise}finally{if(activeSync?.promise===promise)activeSync=null}
 }
 return {
  scope:scopeNow, pull, clearWidget,
  mayAutoSync:()=>{const scope=scopeNow();return Boolean(scope&&prefRead(storage,syncKey(scope))) },
  list:()=>store.list(scopeNow()),
  async enable(){const scope=current(scopeNow());await client.enable();current(scope);return pull()},
  async disable(){const scope=current(scopeNow());await client.disable();current(scope);clearWidget();return pull()},
  async send(blob,id=crypto.randomUUID()){
   const scope=current(scopeNow());await validateMemoryJPEG(blob);current(scope);
   const {createdAt}=await client.send({id,blob});
   // Keep a device copy of the photo that was actually sent, not the raw camera image.
   try{await store.save(scope,{id,blob,createdAt,direction:'sent'});}
   catch{throw Object.assign(Error('Photo sent, but this device could not save a copy.'),{photoSent:true})}
  },
  async sendClip(item,id=crypto.randomUUID()){
   const scope=current(scopeNow()),media=await validateMemoryClip(item);current(scope);
   const {createdAt}=await client.sendClip({id,...media});current(scope);
   try{await store.save(scope,{id,...media,createdAt,direction:'sent'});}
   catch{throw Object.assign(Error('Clip sent, but this device could not save a copy.'),{photoSent:true})}
  },
  async remove(id){const scope=current(scopeNow());await store.remove(scope,id);const rows=await store.list(current(scope));if(prefRead(storage,syncKey(scope)))await updateWidget(scope,rows);return rows},
  hideWidget(){const scope=scopeNow();return !scope||prefRead(storage,widgetKey(scope))},
  setHideWidget(value){const scope=current(scopeNow());if(!prefWrite(storage,widgetKey(scope),Boolean(value)))throw Error('Widget preference could not be saved.');if(value)clearWidget();},
 };
}