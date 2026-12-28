import {createConnectedMoments,renderConnectedMoments} from './loom-connected-moments.js';
import {groupMemories,localMemoryGallery} from './loom-partner-memory-store.js';
import {createPartnerMemorySync} from './loom-partner-memory-sync.js';
import {createPartnerMemoriesClient} from './loom-partner-memories-client.js';
import {mountPartnerMemoryEditor} from './loom-partner-memory-editor.js';
import {partnerMemoryStickerGroups} from './loom-partner-memory-stickers.js';

const styles=[['polaroid','Polaroid'],['film','Film frame'],['pixel','Pixel frame']];
const dateHeadline=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'});
export function makePartnerMemoryRuntime({role,getPair,getHistorySlot,native=globalThis.LoomAndroid}){
 const client=createPartnerMemoriesClient({getPair});
 const sync=createPartnerMemorySync({role,getPair,native,client});
 const moments=createConnectedMoments({client,scopeNow:sync.scope});
 let lastPoll=0,activeScope=null,backoffUntil=0;
 const observers=new Map();
 function poll(force=false){
  if(document.hidden)return;
  const scope=sync.scope();
  if(scope!==activeScope){if(activeScope)sync.clearWidget();activeScope=scope;lastPoll=0;backoffUntil=0}
  if(!scope||!sync.mayAutoSync())return;
  let widget=false;try{widget=Boolean(native?.partnerMemoryWidgetInstalled?.())}catch{}
  const now=Date.now(),cadence=[...observers.values()].some(o=>o.active)||widget?10_000:60_000;
  if(now<backoffUntil||now-lastPoll<(force?2_000:cadence-250))return;
  lastPoll=now;
  sync.pull().then(async state=>{
   let events=null;if(state.ready&&[...observers.values()].some(o=>o.includeMoments))events=await moments.pull().catch(()=>null);
   if(sync.scope()===scope)for(const fn of observers.keys())fn(state,events)
  })
   .catch(error=>{if(error?.status===429)backoffUntil=Date.now()+60_000});
 }
 const onVisible=()=>{if(!document.hidden)poll(true)};
 document.addEventListener('visibilitychange',onVisible);window.addEventListener('online',onVisible);
 const timer=window.setInterval(()=>poll(),10_000);
 poll(true);
 const openLocal=()=>localMemoryGallery({role,getPair,getHistorySlot});
 return {sync,native,poll,moments,role,openLocal,subscribe(fn,{includeMoments=true,active=true}={}){observers.set(fn,{includeMoments,active});return()=>observers.delete(fn)},dispose(){
  clearInterval(timer);observers.clear();window.removeEventListener('online',onVisible);document.removeEventListener('visibilitychange',onVisible)
 }};
}
export function mountPartnerMemories({runtime,onBack,onConnect,destination=null}){
 const local=runtime.openLocal?.(),sync=local||runtime.sync;
 const {native,moments,role}=runtime;
 const root=document.createElement('section');
 root.className='loom-memory';
 let stopped=false,editorStop=null,preview=null,state={rows:[]},busy=false;
 let imageURLs=[],momentRows=[],momentsView=null;
 const displayedNudges=new Set();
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
   add(el('div'),el('p',local?'ON THIS DEVICE':'PARTNER TOOL','eyebrow'),el('h1','Memories')));
 }
 root.append(header(),status,body);
 function backInside(){
  if(momentsView?.modalOpen())return momentsView.close();
  if(preview?.open){preview.close();return true}
  if(editorStop&&(busy||editorStop.handleBack?.()))return true;
  if(editorStop){editorStop();editorStop=null;paint();return true}
  return false;
 }
 function destroy(){
  window.removeEventListener('storage',checkScope);
  stopped=true;stopSync?.();momentsView?.stop();momentsView=null;
  editorStop?.();editorStop=null;
  if(preview?.open)preview.close();
  releaseImages();
 }
 const samePair=()=>Boolean(initialScope)&&initialScope===sync.scope();
 function checkScope(){
  if(stopped||!initialScope||samePair())return;
  if(preview?.open)preview.close();
  editorStop?.();editorStop=null;momentsView?.stop();momentsView=null;
  state={rows:[]};paint();update('Your connection changed. Reopen Memories.');
 }
 window.addEventListener('storage',checkScope);
 function openPhoto(row){
  if(stopped||!samePair())return;
  preview=el('dialog',null,'loom-memory-photo');
  const clip=row.kind==='clip', item=clip?el('video',null,'loom-memory-clip-player'):el('img');
  preview.setAttribute('aria-label',clip?'Memory clip':'Memory photo');
  const url=URL.createObjectURL(row.blob),source=clip?URL.createObjectURL(row.clip):url;
  item.src=source;
  if(clip){item.poster=url;item.controls=true;item.playsInline=true;item.muted=true;item.preload='metadata';
   item.setAttribute('aria-label',row.direction==='received'?'Clip from your partner':'Clip you sent');}
  else item.alt=row.direction==='received'?'Photo from your partner':'Photo you sent';
  const close=button('Close',()=>preview.close());
  const reply=row.direction==='received'&&state.ready?button(clip?'Reply with a moment':'Reply with photo',()=>{preview.close();void openEditor({replyTo:row.id})},'primary'):null;
  const discard=button('Remove from this device',async()=>{
   if(stopped||!samePair())return;
   if(!confirm((clip?'Remove this clip':'Remove this photo')+' from this device? Your partner’s copy is not affected.'))return;
   discard.disabled=true;
   try{state={...state,rows:await sync.remove(row.id)};preview.close();paint();update(clip?'Clip removed from this device.':'Photo removed from this device.')}
   catch{discard.disabled=false;update('Could not remove this memory. Try again.')}
  });
  preview.addEventListener('close',()=>{
   if(clip){item.pause();item.removeAttribute('src');item.load();URL.revokeObjectURL(source)}
   URL.revokeObjectURL(url);preview.remove();preview=null;
  },{once:true});
  add(preview,item,add(el('div',null,'loom-memory-photo-controls'),reply,close,discard));
  root.append(preview);preview.showModal();
 }
 function memoryTile(row){
  const b=button('',()=>openPhoto(row),'loom-memory-tile');
  const img=el('img');img.alt=row.direction==='received'?'Their photo':'Your photo';img.loading='lazy';img.decoding='async';
  img.src=URL.createObjectURL(row.blob);imageURLs.push(img.src);
  const clip=row.kind==='clip';b.dataset.clip=String(clip);
  b.setAttribute('aria-label',clip?(row.direction==='received'?'View clip from your partner':'View your clip'):'View '+img.alt.toLowerCase());
  const indicator=clip?el('span','▶','loom-memory-clip-indicator'):null;
  if(indicator)indicator.setAttribute('aria-hidden','true');
  add(b,img,indicator,el('span',row.direction==='received'?'From your partner':'From you'));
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
  if(stopped||editorStop||momentsView?.modalOpen())return;
  momentsView?.stop();momentsView=null;
  releaseImages();body.replaceChildren();
  if(!samePair()){
   body.append(add(el('section',null,'loom-memory-shelf'),el('h2','A little memory exchange'),
    el('p','Link with your partner to take and swap photos. Nothing is shared until both of you turn Memories on.','muted'),
    onConnect&&button('Open Partner sharing',onConnect,'primary')));
   return;
  }
  const hero=el('section',null,'loom-memory-hero');
  if(local){
   add(hero,el('h2','Saved on this device'),el('p','Photos and clips from your previous link stay here. Sharing is off.'),
    onConnect&&button('Connection settings',onConnect));
  }else if(state.enabled===undefined){
   add(hero,el('h2','A little memory exchange'),el('p','Checking your connection.'),button('Retry',()=>reload(true)));
  }else if(!state.enabled){
   add(hero,el('h2','A little memory exchange'),el('p','Both of you turn this on first. Nothing is sent until you choose to send it. Delivered memories stay on each device.'),
    button('Turn on Memories',async()=>action(()=>sync.enable(),'Memories are on for this connection.'),'primary'));
  }else if(!state.ready){
   add(hero,el('h2','Waiting for your partner'),el('p','They can turn on Memories from Tools on their device. Nothing can be sent until they do.'));
  }else{
   add(hero,el('h2','Send a little moment'),el('p','Tap for a photo, or hold the shutter for a silent clip on supported devices.'),button('Take a photo',openEditor,'primary'));
  }
  const actions=el('div',null,'loom-memory-actions');
  if(state.enabled)actions.append(button('Check for photos',()=>reload(true)));
  if(state.enabled)actions.append(button('Turn off sharing',()=>{
   if(confirm('Turn off photo sharing? Photos already saved on either device stay there.'))action(()=>sync.disable(),'Photo sharing is off.');
  }));
  add(hero,actions);body.append(hero);
  const groups=groupMemories(state.rows||[]);
  const shelf=add(el('section',null,'loom-memory-shelf'),el('h2','Your photo days'));
  if(!groups.length)shelf.append(el('p',local?'No photos or clips saved from this link.':'Photos and clips you send or receive will show up here on this device.','muted'));
  for(const group of groups){
   const [year,month,day]=group.day.split('-').map(Number);
   const dayName=dateHeadline.format(new Date(year,month-1,day,12));
   const row=add(el('section',null,'loom-memory-day'),el('h3',dayName));
   const tiles=el('div',null,'loom-memory-grid');
   for(const item of [...group.received,...group.sent])tiles.append(memoryTile(item));
   shelf.append(add(row,tiles));
  }
  if(moments&&state.ready){momentsView=renderConnectedMoments({moments,role,displayedNudges,stickers:partnerMemoryStickerGroups,events:momentRows,media:state.rows??[],onPhoto:openPhoto,onChanged:()=>refreshMoments(false),canSend:()=>!stopped&&!busy&&samePair()&&state.ready});body.append(momentsView.root)}
  add(body,shelf,state.enabled&&widgetSettings());
 }
 async function action(fn,done){
  if(busy||stopped||!samePair())return;
  busy=true;body.setAttribute('aria-busy','true');
  try{state=await fn();if(stopped)return;paint();update(done);void refreshMoments(true)}
  catch{if(!stopped)update('Memories couldn’t connect right now. Try again in a moment.')}
  finally{busy=false;body.removeAttribute('aria-busy')}
 }
 async function refreshMoments(network=false){
  if(!moments||stopped||!samePair()||!state.ready)return;
  try{momentRows=await (network?moments.pull():moments.list());if(!stopped&&!preview?.open)paint()}catch{}
 }
 async function reload(interactive=false){
  if(local){
   try{
    state={rows:await local.list()};
    if(!stopped)paint();
   }catch{update('Couldn’t open the saved photos and clips. Reopen Memories to retry.')}
   return;
  }
  if(interactive)return action(()=>sync.pull(),'Your photo history is up to date for this device.');
  if(!samePair()){paint();return;}
  try{
   state={rows:await sync.list()};
   if(!stopped)paint();
   state=await sync.pull();
   if(!stopped){paint();void refreshMoments(true)}
  }catch{
   if(!stopped)update('Can’t check for new photos right now. Saved photos are still on this device.');
  }
 }
 async function openEditor({replyTo=null}={}){
  if(stopped||editorStop||!state.ready||!samePair())return;
  releaseImages();body.replaceChildren();update();
  const photoId=crypto.randomUUID(),replyId=crypto.randomUUID();
  const original=state.rows?.find(row=>row.id===replyTo&&row.direction==='received'&&row.kind!=='clip');
  const onSend=async blob=>{
   if(busy||stopped||!samePair())throw Error('This partner connection is no longer available.');
   busy=true;
   try{
    await sync.send(blob,photoId);
    if(stopped||!samePair())return;
    let paired=true;if(moments&&original){try{momentRows=await moments.send('photo-reply',{originalId:original.id,replyId:photoId},replyId).then(()=>moments.list())}catch(error){paired=error?.momentSent===true}}
    if(!stopped){state={...state,rows:await sync.list()};editorStop?.();editorStop=null;paint();update(paired?'Photo sent.':'Photo sent, but Loom could not pair it with the original.')}
   }catch(error){
    if(error?.photoSent&&!stopped){editorStop?.();editorStop=null;paint();update(error.message);return}
    throw Error('Could not confirm delivery. Check your connection and try again.');
   }finally{busy=false}
  };
  const clipId=crypto.randomUUID();
  const onSendClip=async item=>{
   if(busy||stopped||!samePair())throw Error('This partner connection is no longer available.');
   busy=true;
   try{
    await sync.sendClip(item,clipId);
    if(stopped||!samePair())return;
    if(!stopped){state={...state,rows:await sync.list()};editorStop?.();editorStop=null;paint();update('Clip sent.')}
   }catch(error){
    if(error?.photoSent&&!stopped){editorStop?.();editorStop=null;paint();update(error.message);return}
    throw error;
   }finally{busy=false}
  };
  editorStop=mountPartnerMemoryEditor({mount:body,stickers:partnerMemoryStickerGroups,onSend,onSendClip,replyTo,onBack:backInside});
 }
 function openNudge(){
  if(stopped||busy||editorStop||preview?.open)return false;
  if(momentsView?.openNudge())return true;
  if(!state.ready||!samePair())update('Both of you need to be connected and have Memories on before sending a nudge.');
  return false;
 }
 function openFromWidget(target){
  if(local)return;
  if(target==='nudge'){openNudge();return;}
  if(stopped||busy||editorStop||preview?.open||!samePair()||!state.ready)return;
  if(target==='camera'){void openEditor();return;}
  if(typeof target?.memoryId==='string'){
   const item=state.rows?.find(row=>row.direction==='received'&&row.id===target.memoryId);
   if(item)openPhoto(item);else update('This Memory is no longer available on this device.');
   return;
  }
  if(target!=='latest'||sync.hideWidget())return;
  const latest=state.rows?.find(row=>row.direction==='received');
  if(latest)openPhoto(latest);
 }
 const stopSync=local?null:runtime.subscribe?.((next,events)=>{
  if(stopped||busy||!samePair())return;
  const was=state,oldEvents=momentRows;state=next;if(events)momentRows=events;
  const keys=rows=>(rows||[]).map(r=>r.id).join('<');
  if(!preview?.open&&(was.enabled!==state.enabled||was.ready!==state.ready||keys(was.rows)!==keys(state.rows)||keys(oldEvents)!==keys(momentRows)))paint();
 });
 paint();
 reload().then(()=>openFromWidget(destination));
 return {root,stop:destroy,handleBack:backInside,openFromWidget};
}
