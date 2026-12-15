// Versioned, same-origin recordings are included in the ordinary offline web cache.
// Keep the path immutable: bump the filename when replacing a recording.
export const nightSampleRate=16000;
const files=Object.freeze({window:'window-v1.pcm',canopy:'canopy-v1.pcm'});
export function nightRecordingUrl(id){
 return Object.hasOwn(files,id)?new URL('./assets/night-sounds/'+files[id],import.meta.url):null;
}
export function decodeNightRecording(pcm){
 const data=new DataView(pcm);
 if((data.byteLength&1)!==0||data.byteLength<12*nightSampleRate*2||data.byteLength>45*nightSampleRate*2)
  throw new RangeError('Invalid Night Sounds recording');
 return Float32Array.from({length:data.byteLength/2},(_,i)=>data.getInt16(i*2,true)/32768);
}
export async function fetchNightRecording(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(3500)});
 if(!response.ok)throw new Error('Could not load Night Sounds recording');
 return decodeNightRecording(await response.arrayBuffer());
}
