import {groupMemories} from './loom-partner-memory-store.js';
import {createPartnerMemorySync} from './loom-partner-memory-sync.js';
import {createPartnerMemoriesClient} from './loom-partner-memories-client.js';
import {mountPartnerMemoryEditor} from './loom-partner-memory-editor.js';
import {partnerMemoryStickerGroups} from './loom-partner-memory-stickers.js';

const styles=[['polaroid','Polaroid'],['film','Film frame'],['pixel','Pixel frame']];
const dateHeadline=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'});
export function makePartnerMemoryRuntime({role,getPair,native=globalThis.LoomAndroid}){
 const client=createPartnerMemoriesClient({getPair});
 const sync=createPartnerMemorySync({role,getPair,native,client});
 let lastPoll=0,wasPaired=false;
 function poll(force=false){
  if(document.hidden)return;
  if(!sync.scope()){if(wasPaired)sync.clearWidget();wasPaired=false;return}
  wasPaired=true;
  if(!sync.mayAutoSync()||(!force&&Date.now()-lastPoll<59_000))return;
  lastPoll=Date.now();sync.pull().catch(()=>{});
 }
 const onVisible=()=>{if(!document.hidden)poll(true)};
 document.addEventListener('visibilitychange',onVisible);
 const timer=window.setInterval(()=>poll(),60_000);
 poll(true);
 return {sync,native,poll,dispose(){clearInterval(timer);document.removeEventListener('visibilitychange',onVisible)}};
}
export function mountPartnerMemories({runtime,onBack,onConnect,compose=false}){
 const {sync,native}=runtime;
 const root=document.createElement('section');
 root.className='loom-memory';
 let stopped=false,editorStop=null,preview=null,state={rows:[]},busy=false;
 let imageURLs=[];
 const el=(tag,text,cl)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cl)n.className=cl;return n};
 const add=(parent,...items)=>{parent.append(...items.filter(Boolean));return parent};
 const button=(name,fn,cls='quiet')=>{const b=el('button',name,cls);b.type='button';b.addEventListener('click',fn);return b};
 const status=el('p',null,'loom-memory-status');status.setAttribute('role','status');
 const body=el('div',null,'loom-memory-body');
 const initialScope=sync.scope();
 const update=(value='')=>{if(!stopped)status.textContent=value};
 const releaseImages=()=>{for(const url of imageURLs)URL.revokeObjectURL(url);imageURLs=[]};
 function header(){
  const back=button('←',()=>{if(!backInside())onBack?.()},'loom-memory-back');
  back.setAttribute('aria-label','Back');
  return add(el('header',null,'loom-memory-header'),back,
   add(el('div'),el('p','PARTNER TOOL','eyebrow'),el('h1','Memories')));
 }
 root.append(header(),status,body);
 function backInside(){
  if(preview?.open){preview.close();return true}
  if(editorStop&&busy)return true;
  if(editorStop){editorStop();editorStop=null;paint();return true}
  return false;
 }
 function destroy(){
  stopped=true;
  editorStop?.();editorStop=null;
  if(preview?.open)preview.close();
  releaseImages();
 }
 const samePair=()=>Boolean(initialScope)&&initialScope===sync.scope();
 function openPhoto(row){
  if(stopped||!samePair())return;
  preview=el('dialog',null,'loom-memory-photo');preview.setAttribute('aria-label','Memory photo');
  const img=el('img');img.alt=row.direction==='received'?'Photo from your partner':'Photo you sent';
  const url=URL.createObjectURL(row.blob);img.src=url;
  const close=button('Close',()=>preview.close());
  const discard=button('Remove from this device',async()=>{
   if(!confirm('Remove this photo from this device? Your partner’s copy is not affected.'))return;
   discard.disabled=true;
   try{state={...state,rows:await sync.remove(row.id)};preview.close();paint();update('Photo removed from this device.')}
   catch{discard.disabled=false;update('Could not remove the photo. Try again.')}
  });
  preview.addEventListener('close',()=>{URL.revokeObjectURL(url);preview.remove();preview=null},{once:true});
  add(preview,img,add(el('div',null,'loom-memory-photo-controls'),close,discard));
  root.append(preview);preview.showModal();
 }
 function memoryTile(row){
  const b=button('',()=>openPhoto(row),'loom-memory-tile');
  const img=el('img');img.alt=row.direction==='received'?'Their photo':'Your photo';img.loading='lazy';img.decoding='async';
  img.src=URL.createObjectURL(row.blob);imageURLs.push(img.src);
  b.setAttribute('aria-label','View '+img.alt.toLowerCase());
  add(b,img,el('span',row.direction==='received'?'From your partner':'From you'));
  return b;
 }
 function widgetSettings(){
  if(!native?.partnerMemoryWidgetAvailable?.()&&!native?.partnerMemoryWidgetInstalled?.())return null;
  const wrap=add(el('section',null,'loom-memory-widget'),
   el('h2','Home-screen widget'),
   el('p','Photos on your home screen may be visible to anyone using your phone. Turn on the postcard instead to keep the photo inside Loom.','muted'));
  const frame=el('div',null,'loom-memory-frames');
  for(const [id,label] of styles){
   const pin=button(label,()=>{
    try{update(native.pinPartnerMemoryWidget(id)?'Confirm the widget on your Android home screen.':'Add the widget from your Android home-screen widget picker.')}
    catch{update('Add the widget from your Android home-screen widget picker.')}
   },'quiet');
   pin.dataset.frame=id;
   if(!native?.partnerMemoryWidgetAvailable?.())pin.disabled=true;
   frame.append(pin);
  }
  const label=el('label',null,'loom-memory-privacy');
  const toggle=el('input');toggle.type='checkbox';toggle.checked=sync.hideWidget();
  toggle.addEventListener('change',async()=>{
   try{sync.setHideWidget(toggle.checked);if(!toggle.checked)await reload();}
   catch{toggle.checked=sync.hideWidget();update('Could not update this device’s widget preference.')}
  });
  return add(wrap,frame,add(label,toggle,el('span','Show a postcard instead of my partner’s photo')));
 }
 function paint(){
  if(stopped||editorStop)return;
  releaseImages();body.replaceChildren();
  if(!samePair()){
   body.append(add(el('section',null,'loom-memory-shelf'),el('h2','A little photo exchange'),
    el('p','Link with your partner to take and swap photos. Nothing is shared until both of you turn Memories on.','muted'),
    onConnect&&button('Open Partner sharing',onConnect,'primary')));
   return;
  }
  const hero=el('section',null,'loom-memory-hero');
  if(state.enabled===undefined){
   add(hero,el('h2','A little photo exchange'),el('p','Checking your connection.'),button('Retry',()=>reload(true)));
  }else if(!state.enabled){
   add(hero,el('h2','A little photo exchange'),el('p','Both of you turn this on first. A photo is sent only after you tap Send. Delivered photos stay on each device.'),
    button('Turn on Memories',async()=>action(()=>sync.enable(),'Memories are on for this connection.'),'primary'));
  }else if(!state.ready){
   add(hero,el('h2','Waiting for your partner'),el('p','They can turn on Memories from Tools on their device. Nothing can be sent until they do.'));
  }else{
   add(hero,el('h2','Send a little moment'),el('p','Take a photo, draw on it, or add Pia and Ember stickers.'),button('Take a photo',openEditor,'primary'));
  }
  const actions=el('div',null,'loom-memory-actions');
  if(state.enabled)actions.append(button('Check for photos',()=>reload(true)));
  if(state.enabled)actions.append(button('Turn off sharing',()=>{
   if(confirm('Turn off photo sharing? Photos already saved on either device stay there.'))action(()=>sync.disable(),'Photo sharing is off.');
  }));
  add(hero,actions);body.append(hero);
  const groups=groupMemories(state.rows||[]);
  const shelf=add(el('section',null,'loom-memory-shelf'),el('h2','Your photo days'));
  if(!groups.length)shelf.append(el('p','Photos you send or receive will show up here on this device.','muted'));
  for(const group of groups){
   const [year,month,day]=group.day.split('-').map(Number);
   const dayName=dateHeadline.format(new Date(year,month-1,day,12));
   const row=add(el('section',null,'loom-memory-day'),el('h3',dayName));
   const tiles=el('div',null,'loom-memory-grid');
   for(const item of [...group.received,...group.sent])tiles.append(memoryTile(item));
   shelf.append(add(row,tiles));
  }
  add(body,shelf,state.enabled&&widgetSettings());
 }
 async function action(fn,done){
  if(busy||stopped||!samePair())return;
  busy=true;body.setAttribute('aria-busy','true');
  try{state=await fn();if(stopped)return;paint();update(done)}
  catch{if(!stopped)update('Memories couldn’t connect right now. Try again in a moment.')}
  finally{busy=false;body.removeAttribute('aria-busy')}
 }
 async function reload(interactive=false){
  if(interactive)return action(()=>sync.pull(),'Your photo history is up to date for this device.');
  if(!samePair()){paint();return;}
  try{
   state={rows:await sync.list()};
   if(!stopped)paint();
   state=await sync.pull();
   if(!stopped)paint();
  }catch{
   if(!stopped)update('Can’t check for new photos right now. Saved photos are still on this device.');
  }
 }
 async function openEditor(){
  if(stopped||editorStop||!state.ready||!samePair())return;
  releaseImages();body.replaceChildren();update();
  const photoId=crypto.randomUUID();
  const onSend=async blob=>{
   if(busy||stopped||!samePair())throw Error('This partner connection is no longer available.');
   busy=true;
   try{
    await sync.send(blob,photoId);
    if(!stopped){state={...state,rows:await sync.list()};editorStop?.();editorStop=null;paint();update('Photo sent.')}
   }catch(error){
    if(error?.photoSent&&!stopped){editorStop?.();editorStop=null;paint();update(error.message);return}
    throw Error('Could not confirm delivery. Check your connection and try again.');
   }finally{busy=false}
  };
  editorStop=mountPartnerMemoryEditor({mount:body,stickers:partnerMemoryStickerGroups,onSend,onBack:backInside});
 }
 paint();
 reload().then(()=>{if(compose&&!stopped&&state.ready)openEditor()});
 return {root,stop:destroy,handleBack:backInside};
}