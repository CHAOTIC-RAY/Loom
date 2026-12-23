import {loadPhoto} from './loom-partner-memory-canvas.js';

// Both the notebook and wallpaper picker use the existing Android photo bridge.
export function pickPhoto(ready,failed){
 const read=file=>loadPhoto(document,file).then(ready).catch(failed);
 const native=window.LoomAndroid;
 if(!native?.pickPartnerMemoryPhoto){
  const input=document.createElement('input');
  input.type='file';input.accept='image/jpeg,image/png,image/webp';
  input.onchange=()=>{if(input.files?.[0])read(input.files[0])};
  input.click();return;
 }
 const id='memory-'+crypto.randomUUID(),events=new AbortController();
 const timeout=setTimeout(()=>events.abort(),120000);
 window.addEventListener('loom:partner-memory-photo',event=>{
  const result=event.detail;
  if(result?.id!==id)return;
  events.abort();clearTimeout(timeout);
  if(result.error)failed(Error('Could not open that photo.'));
  else if(result.jpeg)read(new Blob([Uint8Array.from(atob(result.jpeg),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
 },{signal:events.signal});
 if(!native.pickPartnerMemoryPhoto(id,'photo')){
  clearTimeout(timeout);events.abort();failed(Error('Could not open the photo picker.'));
 }
}
export function notebookPhoto(source){
 for(let size=420;size>=90;size=Math.floor(size*.8)){
  const scale=Math.min(1,size/Math.max(source.width,source.height));
  const canvas=Object.assign(document.createElement('canvas'),{width:Math.round(source.width*scale),height:Math.round(source.height*scale)});
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const jpeg=canvas.toDataURL('image/jpeg',.76);
  if(jpeg.length<=17500)return jpeg;
 }
 throw Error('Try a smaller photo.');
}
