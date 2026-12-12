// Short Memories are built from a video-only canvas, never microphone/file input.
import {clipMaxDurationMs,clipMaxBytes,validateMemoryClip} from './loom-partner-memory-clip.js';

const clear=no=>{if(no!==null)clearTimeout(no)};
const MIME='video/webm;codecs=vp8';
export const supportsShortClips=(win=globalThis)=>Boolean(win.MediaRecorder?.isTypeSupported?.(MIME)&&win.HTMLCanvasElement?.prototype.captureStream);
const asJPEG=canvas=>new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.63));

export function bindShortClipShutter(shutter,{getVideo,available=()=>true,mirrored=()=>false,onStart,onProgress,onClip,onError}={}){
 const doc=shutter.ownerDocument,win=doc.defaultView;
 let press=null,holdTimer=null,limitTimer=null,paintTimer=null,suppressUntil=0;
 let recording=null,disposed=false,epoch=0;
 function cancel(){
  epoch++;press=null;clear(holdTimer);holdTimer=null;
  if(recording){recording.discard=true;stop(recording)}
 }
 function stop(current){
  clear(limitTimer);limitTimer=null;
  if(paintTimer!==null)clearInterval(paintTimer);paintTimer=null;
  current.duration=Math.min(clipMaxDurationMs,Math.round(performance.now()-current.startAt));
  if(current.recorder.state!=='inactive')current.recorder.stop();
 }
 function report(error){if(!disposed)onError?.(error.message||'Could not record this clip.')}
 function down(event){
  if(disposed||press||recording||shutter.disabled||event.button!==0||event.isPrimary===false||!available()||!supportsShortClips(win))return;
  suppressUntil=0;press={id:event.pointerId,x:event.clientX,y:event.clientY,long:false};
  holdTimer=setTimeout(start,320);
 }
 function start(){
  if(!press||disposed||!available())return;
  const video=getVideo?.();
  if(!video?.videoWidth||!video?.videoHeight||doc.hidden)return;
  press.long=true;let track;
  try{
   const canvas=doc.createElement('canvas');
   const scale=Math.min(1,480/Math.min(video.videoWidth,video.videoHeight));
   const size=Math.min(video.videoWidth,video.videoHeight);
   canvas.width=Math.max(2,Math.floor(size*scale/2)*2);
   canvas.height=canvas.width;
   const ctx=canvas.getContext('2d',{alpha:false});
   if(!ctx)throw Error('This device could not prepare clip recording.');
   const flip=mirrored();
   const paint=()=>{ctx.save();try{if(flip){ctx.translate(canvas.width,0);ctx.scale(-1,1)}ctx.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,canvas.width,canvas.height)}
    finally{ctx.restore()}};
   paint();
   const thumb=doc.createElement('canvas'),ratio=Math.min(1,256/Math.max(canvas.width,canvas.height));
   thumb.width=Math.max(1,Math.round(canvas.width*ratio));thumb.height=Math.max(1,Math.round(canvas.height*ratio));
   thumb.getContext('2d',{alpha:false}).drawImage(canvas,0,0,thumb.width,thumb.height);
   const poster=asJPEG(thumb);
   const stream=canvas.captureStream(18);
   track=stream.getVideoTracks()[0];
   if(!track||stream.getAudioTracks().length)throw Error('This device could not prepare silent recording.');
   const recorder=new win.MediaRecorder(stream,{mimeType:MIME,videoBitsPerSecond:340_000});
   const current={recorder,track,epoch,poster,size:0,chunks:[],discard:false,reason:null,startAt:performance.now(),duration:0};
   recording=current;
   recorder.addEventListener('dataavailable',event=>{
    if(!event.data?.size||current.discard)return;
    current.size+=event.data.size;
    if(current.size>clipMaxBytes){current.discard=true;current.reason='That clip was too large. Try a shorter one.';stop(current);return}
    current.chunks.push(event.data);
   });
   recorder.addEventListener('error',()=>{current.discard=true;current.reason='Recording failed. Try again.';stop(current)});
   recorder.addEventListener('stop',async()=>{
    current.track.stop();
    if(recording===current){
     clear(limitTimer);limitTimer=null;
     if(paintTimer!==null)clearInterval(paintTimer);paintTimer=null;
     recording=null;
    }
    if(disposed||current.epoch!==epoch)return;
    if(current.reason){report(Error(current.reason));return}
    if(current.discard)return;
    try{
     const clip=new Blob(current.chunks,{type:'video/webm'}),poster=await current.poster;
     const result=await validateMemoryClip({clip,blob:poster,durationMs:current.duration});
     if(!disposed&&current.epoch===epoch)onClip?.(result);
    }catch(error){if(current.epoch===epoch)report(error)}
   },{once:true});
   recorder.start(200);
   paintTimer=setInterval(()=>{
    try{paint();onProgress?.(Math.min(1,(performance.now()-current.startAt)/clipMaxDurationMs))}
    catch{current.discard=true;current.reason='The camera moved away. Try recording again.';stop(current)}
   },1000/18);
   limitTimer=setTimeout(()=>stop(current),clipMaxDurationMs);
   onStart?.();
  }catch(error){track?.stop();recording=null;report(error)}
 }
 function move(event){
  if(!press||press.id!==event.pointerId||press.long)return;
  if(Math.hypot(event.clientX-press.x,event.clientY-press.y)>14){clear(holdTimer);holdTimer=null;press=null}
 }
 function finish(event){
  if(!press||press.id!==event.pointerId)return;
  const wasLong=press.long;clear(holdTimer);holdTimer=null;press=null;
  if(!wasLong)return;
  suppressUntil=performance.now()+750;
  if(event.type==='pointercancel'){cancel();return}
  if(recording)stop(recording);
 }
 function click(event){if((press?.long||performance.now()<suppressUntil)&&event.detail!==0){event.preventDefault();event.stopImmediatePropagation();suppressUntil=0}}
 function context(event){if(press){event.preventDefault()}}
 function hide(){if(doc.hidden)cancel()}
 shutter.addEventListener('pointerdown',down);
 shutter.addEventListener('click',click,true);shutter.addEventListener('contextmenu',context);
 doc.addEventListener('pointermove',move,true);doc.addEventListener('pointerup',finish,true);doc.addEventListener('pointercancel',finish,true);
 doc.addEventListener('visibilitychange',hide);
 return {cancel,dispose(){
  disposed=true;cancel();
  shutter.removeEventListener('pointerdown',down);
  shutter.removeEventListener('click',click,true);shutter.removeEventListener('contextmenu',context);
  doc.removeEventListener('pointermove',move,true);doc.removeEventListener('pointerup',finish,true);doc.removeEventListener('pointercancel',finish,true);
  doc.removeEventListener('visibilitychange',hide);
 }};
}
