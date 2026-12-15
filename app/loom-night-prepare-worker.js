import {renderNightTrack} from './loom-night-sounds.js';

// Produce samples without blocking the playback UI or the next mixer update.
self.onmessage=({data:id})=>{
 try{
  const {samples}=renderNightTrack(id);
  self.postMessage({id,samples},[samples.buffer]);
 }catch{
  self.postMessage({id,error:true});
 }
};
