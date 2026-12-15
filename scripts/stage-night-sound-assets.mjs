import fs from 'node:fs';
import path from 'node:path';
import {nightSoundTracks,renderNightTrack} from '../app/loom-night-sounds.js';
import {decodeNightRecording,nightRecordingUrl} from '../app/loom-night-recordings.js';

export function stageNightSoundAssets(directory){
 fs.mkdirSync(directory,{recursive:true});
 let bytes=0;
 for(const {id} of nightSoundTracks){
  if(!/^[a-z]{1,16}$/.test(id))throw Error('Invalid native audio layer id');
  const recording=nightRecordingUrl(id);
  if(recording){
   const pcm=fs.readFileSync(recording);
   // Check format bounds through the same decoder used by production Web Audio.
   decodeNightRecording(pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.byteLength));
   fs.writeFileSync(path.join(directory,id+'.pcm'),pcm);bytes+=pcm.length;
   continue;
  }
  const {sampleRate,samples}=renderNightTrack(id);
  if(sampleRate!==16000||!samples.length||samples.length>45*sampleRate)throw Error('Unsupported native Night Sounds render: '+id);
  const pcm=Buffer.alloc(samples.length*2);
  for(let i=0;i<samples.length;i++){
   const sample=samples[i];
   if(!Number.isFinite(sample)||Math.abs(sample)>1)throw Error('Invalid native audio sample: '+id);
   pcm.writeInt16LE(Math.round(sample*32767),i*2);
  }
  fs.writeFileSync(path.join(directory,id+'.pcm'),pcm);bytes+=pcm.length;
 }
 if(bytes>12_500_000)throw Error("Native Night Sounds library exceeds its offline size budget");
 return {count:nightSoundTracks.length,bytes};
}
