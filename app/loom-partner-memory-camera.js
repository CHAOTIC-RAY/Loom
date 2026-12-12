import {bindShortClipShutter,supportsShortClips} from './loom-partner-memory-short-recording.js';
import {captureFrame,loadPhoto} from './loom-partner-memory-canvas.js';

const svgNS='http://www.w3.org/2000/svg';
const paths={
 camera:'M3 8h4l2-3h6l2 3h4v12H3Z M15.5 14a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
 photos:'M4 5h16v14H4Z M4 16l5-5 4 4 2-2 5 5 M16 9h.1',
 flip:'M5 10a7 7 0 0 1 11-4l3 3m0-4v4h-4M19 14a7 7 0 0 1-11 4l-3-3m0 4v-4h4',
 memories:'M4 5h16v14H4Z M8 5v14m8-14v14M4 10h4m-4 4h4m8-4h4m-4 4h4',
 next:'m9 6 6 6-6 6',
};
function glyph(doc,name){
 const s=doc.createElementNS(svgNS,'svg');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');
 s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');
 s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');
 const p=doc.createElementNS(svgNS,'path');p.setAttribute('d',paths[name]);s.append(p);return s;
}

export function createMemoryCamera({root,doc,el,button,takePhoto,ready,say,onMemories,onClip}){
 let stream=null,generation=0,closed=false,finishPermission=null,resetPicker=null,capturePending=false;
 let facing='environment';
 const win=doc.defaultView,native=win?.LoomAndroid;
 const frame=el('section',null,'loom-memory-camera');frame.setAttribute('aria-label','Memory camera');
 frame.dataset.state='idle';frame.dataset.facing=facing;
 const view=el('div',null,'loom-memory-view');
 const video=el('video',null,'loom-memory-viewfinder');
 video.hidden=true;video.muted=true;video.playsInline=true;video.autoplay=true;video.setAttribute('aria-label','Live camera preview');
 const label=el('span','Back camera','loom-memory-facing');
 const empty=el('div',null,'loom-memory-camera-empty');
 const hint=el('p','Use your camera to catch a little moment.');
 const start=button('Enable camera',()=>void open(facing),'quiet loom-memory-camera-enable');
 empty.append(glyph(doc,'camera'),hint,start);
 view.append(video,label,empty);
 const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';file.hidden=true;
 file.addEventListener('change',()=>{
  const blob=file.files?.[0];file.value='';
  if(blob)void read(blob);
 });
 const control=(text,fn,icon)=>{
  const b=button('',fn,'quiet loom-memory-camera-control');
  b.setAttribute('aria-label',text);b.title=text;
  b.append(glyph(doc,icon),el('span',text));return b;
 };
 const pick=control('Photos',()=>pickPhoto(false),'photos');
 const flip=control('Flip',()=>void open(facing==='user'?'environment':'user',false),'flip');
 const shutter=button('',()=>{
  if(closed||capturePending||frame.dataset.state!=='live')return;
  const photo=captureFrame(doc,video,{square:true,mirror:facing==='user'});
  if(photo){stop();ready(photo);}else say('The camera is still getting ready.');
 },'primary loom-memory-shutter');
 shutter.setAttribute('aria-label','Take photo');shutter.title='Take photo';
 shutter.append(el('span',null,'loom-memory-shutter-core'));
 shutter.disabled=true;
 const shortHelp=el('p','Tap for a photo. Hold to record a short clip.','loom-memory-short-help');shortHelp.hidden=true;
 const hold=onClip&&bindShortClipShutter(shutter,{getVideo:()=>video,available:()=>!closed&&!!stream&&frame.dataset.state==='live',
  mirrored:()=>facing==='user',
  onStart:()=>{shutter.dataset.recording='true';say('Recording. Release to preview.');},
  onProgress:value=>shutter.style.setProperty('--clip-progress',String(value)),
  onClip:item=>{stop();onClip(item);},
  onError:error=>{delete shutter.dataset.recording;say(error);}
 });
 const fallback=button('Open phone camera',()=>pickPhoto(true),'quiet loom-memory-phone-camera');fallback.hidden=true;
 const controls=el('div',null,'loom-memory-camera-controls');controls.append(pick,shutter,flip);
 const shelf=button('',()=>onMemories?.(),'quiet loom-memory-camera-gallery');
 shelf.append(glyph(doc,'memories'),el('span','Memories'),glyph(doc,'next'));
 frame.append(view,controls,shortHelp,fallback,shelf,file);
 root.append(frame);
 const updateFacing=value=>{
  facing=value;frame.dataset.facing=value;label.textContent=value==='user'?'Front camera':'Back camera';
  flip.setAttribute('aria-label',value==='user'?'Switch to back camera':'Switch to front camera');
 };
 const setState=(state,text='',showFallback=false)=>{
  frame.dataset.state=state;video.hidden=state!=='live';empty.hidden=state==='live';
  start.hidden=state==='opening'||state==='live';hint.textContent=text||'Use your camera to catch a little moment.';
  pick.disabled=flip.disabled=state==='opening';shutter.disabled=state!=='live'||!video.videoWidth;
  fallback.hidden=!showFallback;shortHelp.hidden=state!=='live'||!hold||!supportsShortClips(win);
 };
 video.addEventListener('loadeddata',()=>{if(!closed&&frame.dataset.state==='live')shutter.disabled=false});
 async function read(blob) {
  const ticket=++generation;
  try{const photo=await loadPhoto(doc,blob);if(!closed&&ticket===generation){say('');ready(photo);}}
  catch(e){if(!closed&&ticket===generation)say(e.message||'Try a different photo.');}
 }
 function stop(){
  generation++;hold?.cancel();delete shutter.dataset.recording;
  finishPermission?.(false);
  resetPicker?.();
  capturePending=false;
  for(const t of stream?.getTracks()||[])t.stop();
  stream=null;video.srcObject=null;
  setState('idle');
 }
 function pickPhoto(systemCamera){
  stop();say('');
  if(native){
   if(typeof native.pickPartnerMemoryPhoto!=='function'){
    say('Photo picking is unavailable in this Android build.');return;
   }
   const ticket=generation,id='memory-'+crypto.randomUUID();
   let timer;
   const receive=event=>{
    const result=event.detail;if(result?.id!==id)return;
    resetPicker?.();
    if(closed||ticket!==generation)return;
    if(result.error){say('Could not read that photo. Try a smaller image.');return;}
    if(!result.jpeg)return;
    try{const bytes=Uint8Array.from(win.atob(result.jpeg),c=>c.charCodeAt(0));void read(new Blob([bytes],{type:'image/jpeg'}));}
    catch{say('Could not read that photo. Try a smaller image.');}
   };
   resetPicker=()=>{win.clearTimeout(timer);win.removeEventListener('loom:partner-memory-photo',receive);resetPicker=null;};
   win.addEventListener('loom:partner-memory-photo',receive);
   timer=win.setTimeout(()=>resetPicker?.(),120_000);
   try{if(native.pickPartnerMemoryPhoto(id,systemCamera?'camera':'photo'))return;}catch{}
   resetPicker?.();say('Could not open your photo picker.');return;
  }
  if(systemCamera)file.setAttribute('capture',facing);else file.removeAttribute('capture');
  file.click();
 }
 async function open(requested=facing,allowDefault=true){
  stop();say('');updateFacing(requested);
  const ticket=generation;
  if(takePhoto){
   capturePending=true;
   try{const blob=await takePhoto(requested);if(blob&&!closed&&ticket===generation)await read(blob);}
   catch{if(!closed&&ticket===generation)setState('idle','Try opening your phone camera instead.',true);}
   finally{capturePending=false;}
   return;
  }
  const devices=win?.navigator.mediaDevices;
  if(!devices?.getUserMedia||native&&typeof native.authorizePartnerMemoryCamera!=='function'){
   setState('blocked','Live camera isn’t available here. Choose a photo instead.',!native||Boolean(native.pickPartnerMemoryPhoto));return;
  }
  setState('opening','Opening camera…');
  try{
   if(native&&!await nativePermission()){
    if(!closed&&ticket===generation)setState('blocked','Allow camera access in Android settings, or choose a photo.');return;
   }
   if(closed||ticket!==generation)return;
   const constraints={width:{ideal:960},height:{ideal:960}};
   let next;
   try{next=await devices.getUserMedia({audio:false,video:{...constraints,facingMode:{exact:requested}}});}
   catch(error){
    if(!allowDefault||closed||ticket!==generation||!['OverconstrainedError','NotFoundError'].includes(error.name))throw error;
    if(native&&!await nativePermission())throw error;
    next=await devices.getUserMedia({audio:false,video:{...constraints,facingMode:{ideal:requested}}});
   }
   if(closed||ticket!==generation){for(const track of next.getTracks())track.stop();return;}
   stream=next;
   const camera=next.getVideoTracks()[0]?.getSettings?.().facingMode;
   if(camera==='user'||camera==='environment')updateFacing(camera);
   video.srcObject=next;setState('live');
   await video.play();
   if(!closed&&ticket===generation)shutter.disabled=!video.videoWidth;
  }catch{
   if(!closed&&ticket===generation){
    for(const track of stream?.getTracks()||[])track.stop();
    stream=null;video.srcObject=null;
    setState('blocked','Live camera didn’t open. Try Photos or your phone camera.',!native||Boolean(native.pickPartnerMemoryPhoto));
   }
  }
 }
 function nativePermission(){
  const state=native.authorizePartnerMemoryCamera();
  if(state==='ready')return true;
  if(state!=='requesting')return false;
  return new Promise(resolve=>{
   let timeout;
   const onResult=e=>finishPermission?.(e.detail?.allowed===true);
   finishPermission=allowed=>{
    win.clearTimeout(timeout);win.removeEventListener('loom:partner-camera-permission',onResult);
    finishPermission=null;resolve(allowed);
   };
   win.addEventListener('loom:partner-camera-permission',onResult);
   timeout=win.setTimeout(()=>finishPermission?.(false),90_000);
  });
 }
 const visibility=()=>{
  if(doc.hidden&&(stream||frame.dataset.state==='opening'&&!finishPermission)){
   stop();say('');
  }
 };
 doc.addEventListener('visibilitychange',visibility);
 return {frame,open,stop,dispose(){closed=true;stop();hold?.dispose();doc.removeEventListener('visibilitychange',visibility);}};
}
