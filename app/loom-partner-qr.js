import {getCode,parseCode} from './partner-crypto.js';
import {loadZxing,scanImageCanvas,pickFoodScanImage} from './loom-food-scans.js';

const size=256;
const allowed=/^loom1\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/;
export function parsePartnerQr(raw){
 if(typeof raw!=='string'||raw.length!==72||!allowed.test(raw))return null;
 const pair=parseCode(raw);
 return pair&&getCode(pair)===raw?raw:null;
}
export function partnerQrMatrix(zx,raw){
 const code=parsePartnerQr(raw);
 if(!code)throw Error('Invalid Loom partner code.');
 return new zx.QRCodeWriter().encode(code,zx.BarcodeFormat.QR_CODE,size,size,new Map([
  [zx.EncodeHintType.MARGIN,4]
 ]));
}
export function decodePartnerQrPixels(zx,data,width,height){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>4_000_000||data.length!==width*height*4)return null;
 const gray=new Uint8ClampedArray(width*height);
 for(let i=0,p=0;i<data.length;i+=4,p++)gray[p]=(data[i]+2*data[i+1]+data[i+2])>>2;
 const source=new zx.RGBLuminanceSource(gray,width,height);
 const bitmap=new zx.BinaryBitmap(new zx.HybridBinarizer(source));
 try{return parsePartnerQr(new zx.QRCodeReader().decode(bitmap).getText());}
 catch(error){
  if(error instanceof zx.NotFoundException||error instanceof zx.FormatException||error instanceof zx.ChecksumException)return null;
  throw error;
 }
}
async function scanLocalQr(input,maxEdge){
 const zx=await loadZxing(),canvas=await scanImageCanvas(input,maxEdge);
 try{
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const {width,height}=canvas;
  return decodePartnerQrPixels(zx,ctx.getImageData(0,0,width,height).data,width,height);
 }finally{canvas.width=canvas.height=1;}
}
function node(tag,value='',cl=''){
 const n=document.createElement(tag);
 if(value)n.textContent=value;
 if(cl)n.className=cl;
 return n;
}
function button(text,run,cl='quiet'){
 const b=node('button',text,cl);b.type='button';b.addEventListener('click',run);return b;
}
function status(){
 const n=node('p','','loom-partner-qr-status muted');n.setAttribute('role','status');return n;
}
function makeQrCanvas(zx,code){
 const matrix=partnerQrMatrix(zx,code),canvas=node('canvas');
 canvas.width=matrix.getWidth();canvas.height=matrix.getHeight();
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Loom partner invite QR code');
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  const i=(y*canvas.width+x)*4,value=matrix.get(x,y)?0:255;
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;
  pixels.data[i+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 return canvas;
}
export function createPartnerQrShare(raw){
 if(!parsePartnerQr(raw))return null;
 const root=node('div','','loom-partner-qr-share');
 const body=node('div','','loom-partner-qr-preview');
 const feedback=status();
 body.hidden=true;
 let generation=0;
 const toggle=button('Show QR code',async()=>{
  const open=body.hidden,mark=++generation;
  body.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'Hide QR code':'Show QR code';
  if(!open){body.replaceChildren();feedback.textContent='';return;}
  feedback.textContent='Preparing your QR code…';
  try{
   const canvas=makeQrCanvas(await loadZxing(),raw);
   if(mark!==generation||body.hidden||!root.isConnected)return;
   const share=button('Share or save QR',async()=>{
    const png=canvas.toDataURL('image/png');
    try{
     if(typeof window.LoomAndroid?.saveInvitationFile==='function'){
      if(window.LoomAndroid.saveInvitationFile(png.split(',')[1],'loom-invite-'+Date.now()+'.png','image/png')!=='ok')throw Error();
      feedback.textContent='Save it somewhere private, then send it to your partner.';
      return;
     }
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!blob)throw Error();
     const file=new File([blob],'loom-partner-qr.png',{type:'image/png'});
     if(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file]});return;}catch(error){if(error?.name==='AbortError')return;}
     }
     const a=node('a');a.href=png;a.download=file.name;a.click();
     feedback.textContent='The QR is an invite. Keep the saved image private.';
    }catch{feedback.textContent='Could not share the QR image. You can still copy the code.';}
   });
   body.replaceChildren(canvas,node('p','In Loom, your partner can scan this or open the saved image. Keep it private, just like the code.','muted'),share);
   feedback.textContent='';
  }catch{
   if(mark===generation&&!body.hidden&&root.isConnected)feedback.textContent='QR is unavailable right now. You can still copy the code.';
  }
 });
 toggle.setAttribute('aria-expanded','false');
 root.append(toggle,body,feedback);
 return root;
}

export function createPartnerQrScanner(input,{confirmLabel='Open partner view'}={}){
 const root=node('div','','loom-partner-qr-scan');
 const panel=node('div','','loom-partner-qr-tools');
 const feedback=status();
 const file=node('input');
 const native=typeof window.LoomAndroid?.pickFoodScanImage==='function';
 const media=navigator.mediaDevices;
 const video=node('video');
 let stream=null,timer=null,generation=0,watch=null;
 file.type='file';
 file.accept='image/png,image/jpeg,image/webp,image/avif,image/heic,image/heif';
 file.hidden=true;
 video.hidden=true;video.muted=true;video.playsInline=true;
 panel.hidden=true;
 function stopCamera(){
  clearTimeout(timer);
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;video.hidden=true;
  stop.hidden=true;
  if(watch){watch.disconnect();watch=null;document.removeEventListener('visibilitychange',onHidden);}
 }
 function close(){
  generation++;stopCamera();panel.hidden=true;
  toggle.setAttribute('aria-expanded','false');
  feedback.textContent='';
 }
 function onHidden(){if(document.hidden){generation++;stopCamera();}}
 const valid=mark=>mark===generation&&root.isConnected&&!panel.hidden;
 function fill(code){
  generation++;stopCamera();panel.hidden=true;toggle.setAttribute('aria-expanded','false');
  input.value=code;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  feedback.textContent='QR read. Tap '+confirmLabel+' to continue.';
  input.focus({preventScroll:true});
 }
 async function picture(source){
  const mark=++generation;stopCamera();
  feedback.textContent='Reading this image on your device…';
  try{
   const image=await source();
   if(!valid(mark))return;
   if(!image){feedback.textContent='';return;}
   const code=await scanLocalQr(image,1600);
   if(!valid(mark))return;
   if(code)fill(code);
   else feedback.textContent='No Loom partner code found in this image. Choose a clearer image or paste the code.';
  }catch{
   if(valid(mark))feedback.textContent='Could not read that image. Try a clear PNG or JPG, or paste the code.';
  }
 }
 file.addEventListener('change',()=>{
  const image=file.files?.[0];file.value='';
  if(image)void picture(()=>image);
 });
 const pick=button('Choose QR image',()=>native?void picture(()=>pickFoodScanImage('photo')):file.click());
 const stop=button('Stop camera',()=>{
  generation++;stopCamera();feedback.textContent='Camera stopped.';
 });
 stop.hidden=true;
 const camera=button('Use camera',async()=>{
  if(native){void picture(()=>pickFoodScanImage('camera'));return;}
  const mark=++generation;stopCamera();
  feedback.textContent='Starting camera…';
  try{
   const next=await media.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:960}}});
   if(!valid(mark)||document.hidden){next.getTracks().forEach(track=>track.stop());return;}
   stream=next;video.srcObject=next;video.hidden=false;stop.hidden=false;
   watch=new MutationObserver(()=>{if(!root.isConnected){generation++;stopCamera();}});
   watch.observe(document.documentElement,{childList:true,subtree:true});
   document.addEventListener('visibilitychange',onHidden);
   await video.play();
   if(!valid(mark))return;
   feedback.textContent='Hold a Loom partner QR code inside the camera view.';
   const scan=async()=>{
    if(!valid(mark))return;
    try{
     const code=video.readyState>=2?await scanLocalQr(video,640):null;
     if(!valid(mark))return;
     if(code){fill(code);return;}
    }catch{
     if(valid(mark)){generation++;stopCamera();feedback.textContent='Camera scanning stopped. Try a QR image or paste the code.';}
     return;
    }
    timer=setTimeout(scan,250);
   };
   void scan();
  }catch{
   if(valid(mark)){stopCamera();feedback.textContent='Camera not available. Choose a QR image or paste the code.';}
  }
 });
 const toggle=button('Scan QR code',()=>{
  if(!panel.hidden){close();return;}
  panel.hidden=false;
  toggle.setAttribute('aria-expanded','true');
  feedback.textContent='Scanning fills the code. It won’t link until you confirm.';
 });
 toggle.setAttribute('aria-expanded','false');
 input.addEventListener('input',()=>{if(!panel.hidden)close();});
 panel.append(node('div','','loom-partner-qr-actions'));
 if(native||typeof media?.getUserMedia==='function')panel.firstElementChild.append(camera);
 panel.firstElementChild.append(pick,stop);
 panel.append(file,video);
 root.append(toggle,panel,feedback);
 return root;
}
