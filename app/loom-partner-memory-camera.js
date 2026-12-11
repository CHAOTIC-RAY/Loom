import {captureFrame,loadPhoto} from './loom-partner-memory-canvas.js';
export function createMemoryCamera({root,doc,el,button,takePhoto,ready,say}){
  let stream=null, generation=0, closed=false, finishPermission=null;
  const win=doc.defaultView, native=win?.LoomAndroid;
  const frame=el('section',null,'loom-memory-camera');
  const title=el('h3','Take a photo');
  const video=el('video',null,'loom-memory-viewfinder');
  video.hidden=true;video.muted=true;video.playsInline=true;video.autoplay=true;
  const shutter=button('Take photo',()=>{
    if(closed)return;
    const photo=captureFrame(doc,video);
    if(photo){stop();ready(photo);}
    else say('The camera is still getting ready.');
  });
  shutter.hidden=true;
  const cancel=button('Close camera',()=>{stop();say('');});cancel.hidden=true;
  const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';file.hidden=true;
  file.addEventListener('change',()=>{
    const blob=file.files?.[0];file.value='';
    if(blob)void read(blob);
  });
  const pick=button('Choose a photo',()=>{stop();file.removeAttribute('capture');file.click();});
  if(native&&!takePhoto)pick.hidden=true;
  const useSystem=button('Open phone camera',()=>file.click());useSystem.hidden=true;
  const front=button('Front camera',()=>void open('user'));
  const rear=button('Back camera',()=>void open('environment'));
  const choices=el('div',null,'loom-memory-actions');
  choices.append(front,rear,pick,useSystem,shutter,cancel);
  frame.append(title,video,choices,file);
  root.append(frame);
  async function read(blob) {
    const ticket=++generation;
    try{const photo=await loadPhoto(doc,blob);if(!closed&&ticket===generation){say('');ready(photo);}}
    catch(e){if(!closed&&ticket===generation)say(e.message||'Try a different photo.');}
  }
  function stop(){
    generation++;
    finishPermission?.(false);
    for(const t of stream?.getTracks()||[])t.stop();
    stream=null;video.srcObject=null;video.hidden=true;shutter.hidden=cancel.hidden=true;
    useSystem.hidden=true;front.disabled=rear.disabled=false;
  }
  async function open(facing){
    stop();say('');
    const ticket=generation;
    file.setAttribute('capture',facing);
    if(takePhoto){
      front.disabled=rear.disabled=true;
      try{const blob=await takePhoto(facing);if(blob&&!closed&&ticket===generation)await read(blob);}
      catch{if(!closed&&ticket===generation){useSystem.hidden=false;say('Try your phone camera instead.');}}
      finally{if(!closed)front.disabled=rear.disabled=false;}
      return;
    }
    if(native&&(typeof native.authorizePartnerMemoryCamera!=='function'||!win?.navigator.mediaDevices?.getUserMedia)){
      say('The camera is unavailable in this Android build.');return;
    }
    if(!win?.navigator.mediaDevices?.getUserMedia){
      // This path remains in the user's tap, so mobile file capture can open directly.
      file.click();return;
    }
    front.disabled=rear.disabled=true;cancel.hidden=false;
    say('Opening camera…');
    try{
      if(native&&!await nativePermission()){
        if(!closed&&ticket===generation){say('Allow camera access in Android settings, then try again.');cancel.hidden=true;}
        return;
      }
      if(closed||ticket!==generation)return;
      const next=await win.navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{exact:facing},width:{ideal:960},height:{ideal:960}}
      });
      if(closed||ticket!==generation){for(const track of next.getTracks())track.stop();return;}
      stream=next;video.srcObject=next;video.hidden=false;shutter.hidden=false;say('');
      void video.play().catch(()=>{});
      shutter.focus({preventScroll:true});
    }catch{
      if(!closed&&ticket===generation){
        useSystem.hidden=Boolean(native);cancel.hidden=true;
        say(native?'This camera did not open. Try again or use the other camera.':'This camera did not open. Try your phone camera or choose a photo.');
      }
    }finally{if(!closed&&ticket===generation)front.disabled=rear.disabled=false;}
  }
  function nativePermission(){
    const state=native.authorizePartnerMemoryCamera();
    if(state==='ready')return true;
    if(state!=='requesting')return false;
    return new Promise(resolve=>{
      let timeout;
      const onResult=e=>finishPermission?.(e.detail?.allowed===true);
      finishPermission=allowed=>{
        clearTimeout(timeout);win.removeEventListener('loom:partner-camera-permission',onResult);
        finishPermission=null;resolve(allowed);
      };
      win.addEventListener('loom:partner-camera-permission',onResult);
      timeout=setTimeout(()=>finishPermission?.(false),90_000);
    });
  }
  const visibility=()=>{if(doc.hidden&&(stream||(!cancel.hidden&&!finishPermission))){stop();say('');}};
  doc.addEventListener('visibilitychange',visibility);
  return {frame,stop,dispose(){closed=true;stop();doc.removeEventListener('visibilitychange',visibility);}};
}
