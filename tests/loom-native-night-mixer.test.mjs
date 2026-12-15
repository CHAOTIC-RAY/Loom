import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {decodeNightRecording,nightRecordingUrl,nightSampleRate} from '../app/loom-night-recordings.js';
import {createNativeNightMixer} from '../app/loom-native-night-mixer.js';
import {createNightMixer,nightSoundTracks,renderNightTrack} from '../app/loom-night-sounds.js';
import {stageNightSoundAssets} from '../scripts/stage-night-sound-assets.mjs';

test('Android bridge carries only allowlisted layer ids, volumes and timer; reopens and stops',()=>{
 const calls=[];
 let wall=10000,poll,cleared=0,native={playing:false,starting:false,error:'',remainingMs:0};
 const bridge={
  nightSoundsState:()=>JSON.stringify(native),
  startNightSounds:text=>{const mix=JSON.parse(text);calls.push(['begin',mix]);native={...native,...mix,starting:true};return true;},
  updateNightSounds:(text,reset)=>{const mix=JSON.parse(text);calls.push(['update',mix,reset]);native={...native,...mix,remainingMs:reset?mix.minutes*60000:native.remainingMs};return true},
  stopNightSounds:()=>{calls.push(['stop']);native={...native,playing:false,starting:false,remainingMs:0}}
 };
 const opts={now:()=>wall,repeat:(fn,ms)=>{assert.equal(ms,520);poll=fn;return 'poll'},cancel:id=>{assert.equal(id,'poll');cleared++}};
 const mixer=createNativeNightMixer(bridge,nightSoundTracks,opts);
 let updates=0;const unsubscribe=mixer.subscribe(()=>updates++);
 mixer.toggle('waves');mixer.volume('waves',120);mixer.setTimer(15);
 assert.equal(calls.length,0,'configure a mix without starting audio');
 mixer.play();assert.equal(mixer.read().starting,true);
 assert.deepEqual(Object.keys(calls[0][1]).sort(),['levels','minutes','selected']);
 assert.ok(calls[0][1].selected.includes('waves'));assert.equal(calls[0][1].levels.waves,100);
 native={...native,playing:true,starting:false,remainingMs:900000,meter:.4,positionMs:835,layersMs:{window:835,pad:835,waves:702},sampleAgeMs:30};poll();
 assert.equal(mixer.read().playing,true);assert.equal(mixer.read().deadline,910000);assert.equal(mixer.read().meter,.4);
 assert.deepEqual(mixer.timeline(),{positionMs:835,positionsMs:{window:835,pad:835,waves:702},sampledAt:9970,receivedAt:10000});
 mixer.volume('waves',20);assert.equal(calls.at(-1)[2],false,'sliders do not restart the timer');
 mixer.setTimer(30);assert.equal(calls.at(-1)[2],true);assert.equal(mixer.read().deadline,1810000);
 const restarted=createNativeNightMixer(bridge,nightSoundTracks,{...opts,repeat:()=>null});
 assert.equal(restarted.read().playing,true);assert.equal(restarted.read().levels.get('waves'),20);
 unsubscribe();const before=updates;wall+=1500;native={...native,playing:false,remainingMs:0,error:'Headphones disconnected.'};poll();
 assert.equal(updates,before);assert.equal(mixer.read().playing,false);assert.equal(mixer.read().deadline,0);assert.equal(mixer.read().meter,0);assert.equal(mixer.timeline(),null);
 assert.equal(mixer.read().error,'Headphones disconnected.');
 assert.equal(cleared,1);
 mixer.play();mixer.stop();assert.equal(calls.at(-1)[0],'stop');assert.equal(mixer.read().starting,false);
});

test('offline native assets cover the full sound catalog at bounded uncompressed size',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'loom-native-night-'));
 try{
  const output=stageNightSoundAssets(dir);
  assert.equal(output.count,nightSoundTracks.length);assert.ok(output.bytes>2_000_000&&output.bytes<=12_500_000);
  const source=await readFile(new URL('../android/src/LoomNightMix.java',import.meta.url),'utf8');
  const registered=source.match(/static final String\[\] IDS=\{([^}]+)\};/)[1].match(/\w+/g);
  assert.deepEqual(new Set(registered),new Set(nightSoundTracks.map(x=>x.id)));
  for(const {id} of nightSoundTracks){
   const pcm=await readFile(join(dir,id+'.pcm'));
   const source=nightRecordingUrl(id);
   if(source){
    assert.deepEqual(pcm,await readFile(source),'identical source and packaged PCM: '+id);
    const samples=decodeNightRecording(pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.byteLength));
    assert.ok(samples.length>=28*nightSampleRate,'long-form recording: '+id);
    const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
    assert.ok(rms>.02&&rms<.048,'moderate recording level: '+id);
    const steps=Array.from(samples.subarray(1),(s,i)=>Math.abs(s-samples[i])).sort((a,b)=>a-b);
    assert.ok(Math.abs(samples[0]-samples.at(-1))<steps[Math.floor(.99*steps.length)],'wrap stays below ordinary peaks: '+id);
    continue;
   }
   const {samples,sampleRate}=renderNightTrack(id);
   assert.equal(sampleRate,16000);assert.equal(pcm.length,samples.length*2);
   for(let i=0;i<samples.length;i+=127)assert.equal(pcm.readInt16LE(i*2),Math.round(samples[i]*32767)||0);
  }
 }finally{await rm(dir,{recursive:true,force:true})}
});


test('browser timeline follows the audio clock and preserves each layer phase across looping',async()=>{
 const node=()=>({connect(){},disconnect(){}});
 const context={currentTime:10,baseLatency:.1,state:'running',destination:{},resume:async()=>{},
  createGain:()=>({...node(),gain:{value:0,cancelAndHoldAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}}}),
  createBufferSource:()=>({...node(),start(){},stop(){}}),
  createBuffer:(_,count)=>({getChannelData:()=>new Float32Array(count)})};
 const mix=createNightMixer({makeContext:()=>context,now:()=>1000});
 await mix.play();
 context.currentTime=14;mix.toggle('keys');
 context.currentTime=35.1;
 const {positionMs,positionsMs}=mix.timeline();
 assert.ok(Math.abs(positionMs-25000)<1);
 assert.ok(Math.abs(positionsMs.pad-1000)<1);
 assert.ok(Math.abs(positionsMs.keys-21000)<1);
 mix.stop();assert.equal(mix.timeline(),null);
});


test('native pause and resume remain distinct from Stop and preserve settings and timer',()=>{
 let phase='playing',clock=500,raw,updates=0;
 const current={selected:['window','pad'],levels:Object.fromEntries(nightSoundTracks.map(t=>[t.id,t.level])),minutes:15};
 const bridge={
  nightSoundsState:()=>JSON.stringify({...current,playing:phase==='playing',paused:phase==='paused',starting:false,
   error:'',remainingMs:phase==='stopped'?0:50000-clock,positionMs:9300,layersMs:{window:9300,pad:9300},sampleAgeMs:0}),
  pauseNightSounds:()=>{phase='paused';return true},
  startNightSounds:text=>{assert.equal(phase,'paused');raw=JSON.parse(text);phase='playing';return true},
  updateNightSounds:()=>{updates++;return true},
  stopNightSounds:()=>{phase='stopped';}
 };
 const mix=createNativeNightMixer(bridge,nightSoundTracks,{now:()=>clock,repeat:()=>17,cancel:()=>{}});
 assert.equal(mix.timeline().positionMs,9300);
 mix.pause();assert.equal(mix.read().paused,true);assert.equal(mix.read().playing,false);assert.equal(mix.timeline(),null);
 clock+=10000;mix.restoreClock();assert.equal(mix.read().deadline,50000);
 mix.play();assert.equal(mix.read().paused,false);assert.equal(mix.read().playing,true);
 assert.equal(mix.timeline().positionMs,9300);assert.deepEqual(raw,current);assert.equal(updates,0);
 mix.stop();assert.equal(phase,'stopped');assert.equal(mix.read().deadline,0);
});

test('a random or saved configuration updates the native player exactly once and does not reset timer',()=>{
 const calls=[];
 let state={playing:true,starting:false,remainingMs:30000};
 const m=createNativeNightMixer({
  nightSoundsState:()=>JSON.stringify(state),
  startNightSounds:()=>assert.fail('an active mix must not restart'),
  updateNightSounds:(body,reset)=>{const config=JSON.parse(body);calls.push([config,reset]);state={...state,...config};return true}
 },nightSoundTracks,{repeat:()=>1,now:()=>50});
 const deadline=m.read().deadline;
 assert.ok(m.applyMix({selected:['canopy','canopy','keys','not-a-track'],levels:{canopy:71,keys:1000}}));
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0][0].selected,['canopy','keys']);
 assert.equal(calls[0][0].levels.canopy,71);
 assert.equal(calls[0][0].levels.keys,100);
 assert.equal(calls[0][1],false);
 assert.equal(m.read().deadline,deadline);
});
