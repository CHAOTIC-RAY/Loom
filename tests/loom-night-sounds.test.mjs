import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeNightRecording,nightRecordingUrl,nightSampleRate} from '../app/loom-night-recordings.js';
import {createNightMixer,nightSoundGroups,nightSoundTimelines,nightSoundTracks,renderNightTrack} from '../app/loom-night-sounds.js';

function rig(resume,loadRecording,makeWorker){
 let wall=100000,created=0,sourceCount=0;
 const scheduled=new Map(),sources=[],gains=[];
 function param(){
  return {events:[],value:1,setValueAtTime(v,t){this.events.push(['set',v,t]);},cancelAndHoldAtTime(t){this.events.push(['hold',t]);},linearRampToValueAtTime(v,t){this.events.push(['ramp',v,t]);}};
 }
 const fakeNode=()=>({connect(){},disconnect(){}});
 const context={
  currentTime:10,destination:{},resume:resume||(()=>Promise.resolve()),
  createGain(){const n={...fakeNode(),gain:param()};gains.push(n);return n;},
  createBufferSource(){
   sourceCount++;const s={...fakeNode(),started:0,stops:[],start(){this.started++;},stop(t){this.stops.push(t);}};
   sources.push(s);return s;
  },
  createBuffer(_ch,length){const data=new Float32Array(length);return {getChannelData:()=>data};}
 };
 const mix=createNightMixer({loadRecording,makeWorker,makeContext:()=>{created++;return context;},now:()=>wall,
  after:(fn,ms)=>{const token=Symbol();scheduled.set(token,{fn,ms});return token;},
  cancel:token=>scheduled.delete(token)});
 return {mix,context,gains,sources,scheduled,created:()=>created,sourceCount:()=>sourceCount,jump(ms){wall+=ms;},
  fire(){const events=[...scheduled.values()];scheduled.clear();for(const event of events)event.fn();}};
}
test('fifteen finite, non-silent original loops are grouped and meet at the repeat seam',()=>{
 const clips=nightSoundTracks.map(({id})=>renderNightTrack(id));
 assert.equal(clips.length,15);
 assert.equal(new Set(nightSoundTracks.map(t=>t.id)).size,15);
 assert.deepEqual(nightSoundGroups.map(g=>nightSoundTracks.filter(t=>t.tone===g.id).length),[3,4,3,5]);
 for(const {sampleRate,samples} of clips){
  assert.equal(sampleRate,16000);
  assert.ok(samples.length>=sampleRate*12);
  let peak=0,sum=0,jump=0;
  for(let i=0;i<samples.length;i++){const s=samples[i];assert.ok(Number.isFinite(s));peak=Math.max(peak,Math.abs(s));sum+=s*s;if(i)jump+=Math.abs(s-samples[i-1]);}
  const rms=Math.sqrt(sum/samples.length);
  assert.ok(rms>.012&&peak<.6,{rms,peak});
  assert.ok(Math.abs(samples.at(-1)-samples[0])<jump/samples.length*5+.0001);
 }
 assert.equal(new Set(clips.map(clip=>clip.samples.slice(0,128).join(','))).size,clips.length);
 assert.throws(()=>renderNightTrack('unknown'),RangeError);
});
test('the seven added sounds remain gentle, and quieter sources are spectrally distinct',()=>{
 const addition=['waves','wind','hearth','meadow','brown','fan','bells'];
 const stats=new Map();
 for(const id of addition){
  const {samples}=renderNightTrack(id);let peak=0,energy=0,difference=0;
  for(let i=0;i<samples.length;i++){
   peak=Math.max(peak,Math.abs(samples[i]));energy+=samples[i]**2;
   if(i)difference+=(samples[i]-samples[i-1])**2;
  }
  assert.ok(peak<.26);
  stats.set(id,{smoothness:Math.sqrt(difference/energy),peak});
 }
 assert.ok(stats.get('brown').smoothness<stats.get('fan').smoothness);
 assert.ok(stats.get('wind').smoothness<stats.get('waves').smoothness);
 assert.ok(stats.get('bells').smoothness<stats.get('meadow').smoothness);
});
test('a fully layered mix has headroom, without altering individually chosen volumes',async()=>{
 const f=rig(),m=f.mix;
 for(const {id} of nightSoundTracks){if(!m.read().selected.has(id))m.toggle(id);m.volume(id,100)}
 await m.play();
 assert.equal(f.sourceCount(),nightSoundTracks.length);
 const worstPeak=f.gains.slice(1).reduce((total,voice,i)=>{
  const samples=f.sources[i].buffer.getChannelData(0);
  let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
  return total+peak*voice.gain.events.at(-1)[1];
 },0);
 assert.ok(worstPeak<=.72001,'even coincident maximum samples stay under the gain ceiling');
 assert.ok([...m.read().levels.values()].every(level=>level===100));
 m.stop();
});
test('one context, independently controllable loops, and reuse on reopening',async()=>{
 const f=rig(),m=f.mix;
 let changes=0;const off=m.subscribe(()=>changes++);
 assert.equal(f.created(),0);
 assert.deepEqual([...m.read().selected],['window','pad']);
 await m.play();
 assert.equal(f.created(),1);
 assert.equal(f.sourceCount(),2);
 off(); // unmount the view without stopping audio
 assert.equal(m.read().playing,true);
 m.toggle('keys');
 assert.equal(f.sourceCount(),3);
 assert.deepEqual(f.sources.map(x=>[x.started,x.loop]),[[1,true],[1,true],[1,true]]);
 m.volume('keys',0);
 assert.equal(f.gains[3].gain.events.at(-1)[1],0);
 assert.equal(m.read().levels.get('pad'),40);
 m.toggle('pad');
 assert.equal(f.sources[1].stops.length,1);
 assert.equal(f.sources[2].stops.length,0);
 assert.equal(changes,2);
 m.stop();assert.equal(m.read().playing,false);
 assert.equal(f.sources.filter(s=>s.stops.length).length,3);
 await m.play();assert.equal(f.created(),1);
 m.stop();
});
test('timer schedules an audio-clock fade, can be changed, and expires against wall time',async()=>{
 const f=rig(),m=f.mix;
 m.setTimer(15);await m.play();
 assert.equal(m.read().deadline,100000+15*60000);
 assert.deepEqual(f.gains[0].gain.events.slice(-2),[['set',1,904],['ramp',0,910]]);
 assert.equal(f.scheduled.size,1);
 m.setTimer(0);
 assert.equal(f.scheduled.size,0);
 assert.deepEqual(f.gains[0].gain.events.at(-1),['ramp',1,10.25]);
 m.setTimer(30);
 f.jump(29*60000+57000);f.context.currentTime=50;
 m.restoreClock();
 assert.deepEqual(f.gains[0].gain.events.slice(-2),[['ramp',.5,50.16],['ramp',0,53]]);
 f.jump(3000);f.fire();
 assert.equal(m.read().playing,false);assert.equal(m.read().deadline,0);
 assert.ok(f.sources.every(s=>s.stops.length===1));
});
test('cancel while opening suppresses a delayed or failed audio context',async()=>{
 let open;const f=rig(()=>new Promise(r=>{open=r;})),m=f.mix;
 const run=m.play();assert.equal(m.read().starting,true);
 m.stop();open();await run;
 assert.equal(m.read().playing,false);assert.equal(f.sourceCount(),0);
 const blocked=rig(()=>Promise.reject(new Error('Autoplay blocked')));
 await blocked.mix.play();assert.equal(blocked.mix.read().playing,false);
 assert.match(blocked.mix.read().error,/couldn’t start/i);
});


test('thunder has three measured, soft rumble onsets exactly on the published 42-second timeline',()=>{
 const {sampleRate,samples}=renderNightTrack('thunder');
 const {seconds,cues}=nightSoundTimelines.thunder;
 assert.equal(seconds,42);
 assert.deepEqual(cues,[1,14.25,27.5]);
 assert.equal(samples.length,sampleRate*seconds);
 assert.deepEqual(samples,renderNightTrack('thunder').samples);
 const onsets=[];
 let silent=true,silence=Infinity,peak=0,highestJump=0,prev=0;
 for(let i=0;i<samples.length;i++){
  const x=samples[i];
  peak=Math.max(peak,Math.abs(x));highestJump=Math.max(highestJump,Math.abs(x-prev));prev=x;
  if(x===0)silence++;else{if(silent)onsets.push(i);silence=0}
  silent=silence>=sampleRate;
 }
 assert.deepEqual(onsets,cues.map(time=>time*sampleRate+1),'first nonzero sample follows each zero crossing at the given cue');
 assert.equal(samples[0],0);assert.equal(samples.at(-1),0);
 assert.ok(peak>.10&&peak<.211,{peak});
 assert.ok(highestJump<.04,{highestJump});
 const energy=(start,end)=>samples.subarray(start*sampleRate,end*sampleRate).reduce((sum,x)=>sum+x*x,0)/(Math.round(end*sampleRate)-Math.round(start*sampleRate));
 for(const time of cues){
  assert.ok(energy(time+.7,time+1.4)>energy(time,time+.16)*35,'onset ramps up gently');
  assert.equal(energy(time-.4,time),0,'the track is quiet just before the flash cue');
 }
 assert.ok(!rig().mix.read().selected.has('thunder'),'thunder is opt-in');
});

test('shared music cue timings describe the actual generated loop lengths',()=>{
 assert.deepEqual(nightSoundTimelines.pad.cues,[0,6,12,18]);
 assert.deepEqual(nightSoundTimelines.keys.cues,[0,2.9,6.1,9.8,12.4,15.2,18.1,21.2]);
 assert.deepEqual(nightSoundTimelines.bells.cues,[.28,5.8,11.7,18.3,23.1]);
 assert.deepEqual(nightSoundTimelines.strings.cues,[0,4,8,12,16,20,24,28]);
 assert.equal(nightSoundTimelines.guitar.cues.length,32);
 assert.equal(nightSoundTimelines.strings.seconds,32);
 assert.equal(nightSoundTimelines.guitar.seconds,32);

 for(const [id,{seconds,cues}] of Object.entries(nightSoundTimelines)){
  const {samples,sampleRate}=renderNightTrack(id);
  assert.equal(samples.length,seconds*sampleRate);
  assert.ok(cues.every((t,i)=>t>=0&&t<seconds&&(!i||t>cues[i-1])));
 }
});

test('every solo track has usable midrange output within its first three seconds',()=>{
 for(const {id,level} of nightSoundTracks){
  const {sampleRate,samples}=renderNightTrack(id);
  const smoothing=1-Math.exp(-2*Math.PI*230/sampleRate);
  const window=sampleRate/10,limit=sampleRate*3;
  let low=0,energy=0,best=0;
  for(let i=0;i<limit;i++){
   const sample=samples[i];low+=smoothing*(sample-low);
   energy+=((sample-low)*.42*level/100/Math.SQRT2)**2;
   if((i+1)%window===0){best=Math.max(best,Math.sqrt(energy/window));energy=0;}
  }
  assert.ok(best>.002, id+' first-three-second midrange RMS: '+best);
 }
});

test('fireplace has distinct crackle bursts with space between them and a bounded seam',()=>{
 const {samples,sampleRate}=renderNightTrack('hearth');
 assert.equal(samples.length,30*sampleRate);
 const windows=[];let low=0,energy=0,peak=0,jump=0,last=0;
 const span=sampleRate/10;
 for(let i=0;i<samples.length;i++){
  const sample=samples[i];peak=Math.max(peak,Math.abs(sample));jump=Math.max(jump,Math.abs(sample-last));last=sample;
  low+=.08*(sample-low);energy+=(sample-low)**2;
  if((i+1)%span===0){windows.push(Math.sqrt(energy/span));energy=0;}
 }
 windows.sort((a,b)=>a-b);
 assert.ok(windows[285]>windows[150]*2.5,'distinct louder crackle windows');
 assert.ok(peak>.12&&peak<.22&&jump<.125,'bounded, softened peaks');
 assert.ok(Math.abs(samples[0]-samples.at(-1))<.016,'bounded seam transition');
 const bedEnergy=(xs)=>xs.reduce((sum,x)=>sum+x*x,0)/xs.length;
 const spanNearSeam=sampleRate*.06;
 assert.ok(bedEnergy(samples.subarray(0,spanNearSeam))>.5*bedEnergy(samples.subarray(spanNearSeam,spanNearSeam*2)),'no fade to silence after seam');
 assert.ok(bedEnergy(samples.slice(-spanNearSeam))>.5*bedEnergy(samples.slice(-2*spanNearSeam,-spanNearSeam)),'no fade to silence before seam');
});


test('web recording PCM uses the native sample clock and scales signed little-endian samples',()=>{
 const url=nightRecordingUrl('window');
 assert.ok(url.pathname.endsWith('/assets/night-sounds/window-v1.pcm'));
 assert.equal(nightRecordingUrl('waves'),null);
 for(const length of [0,1,12*nightSampleRate*2-2,45*nightSampleRate*2+2])assert.throws(()=>decodeNightRecording(new ArrayBuffer(length)),RangeError);
 const data=new ArrayBuffer(12*nightSampleRate*2);
 const words=new DataView(data);words.setInt16(0,16384,true);words.setInt16(2,-8192,true);
 const clip=decodeNightRecording(data);
 assert.deepEqual([...clip.subarray(0,3)],[.5,-.25,0]);
 assert.equal(clip.length,nightSampleRate*12);
});

test('the primary recorded layer plays once on a gapless loop using its actual length',async()=>{
 const requested=[],duration=29.3;
 const samples=new Float32Array(duration*nightSampleRate).fill(.125);
 const f=rig(undefined,(url)=>{requested.push(url.pathname);return samples;}),m=f.mix;
 m.toggle('pad');await m.play();
 assert.equal(requested.length,1);
 assert.equal(f.sources[0].loop,true);
 assert.equal(f.sources[0].buffer.getChannelData(0)[0],.125);
 assert.equal(f.sources[0].buffer.getChannelData(0).length,samples.length);
 f.context.currentTime=10+duration-.01;
 assert.ok(Math.abs(m.timeline().positionsMs.window-(duration*1000-10))<.1);
 f.context.currentTime=10+duration+.01;
 assert.ok(Math.abs(m.timeline().positionsMs.window-10)<.1);
 assert.equal(f.sourceCount(),1);
 m.stop();await m.play();assert.equal(requested.length,1,'decoded PCM is reused');
});

test('delayed recording is not attached after stop or after toggling its layer off',async()=>{
 let resolveWindow,resolveCanopy;
 const f=rig(undefined,(url)=>new Promise(resolve=>{
  if(url.pathname.includes('window-'))resolveWindow=resolve;else resolveCanopy=resolve;
 })),m=f.mix;
 const play=m.play();
 await new Promise(resolve=>setImmediate(resolve));
 m.stop();resolveWindow(new Float32Array(29*nightSampleRate));await play;
 assert.equal(f.sourceCount(),0);
 await m.play();m.toggle('canopy');
 await new Promise(resolve=>setImmediate(resolve));m.toggle('canopy');
 resolveCanopy(new Float32Array(30*nightSampleRate));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sourceCount(),2);
 assert.equal(m.read().playing,true);
});

test('first offline web play can still use the original local synth',async()=>{
 const f=rig(undefined,()=>{throw Error('Offline');});
 await f.mix.play();
 assert.equal(f.mix.read().playing,true);
 assert.equal(f.sources.length,2);
 assert.equal(f.sources[0].buffer.getChannelData(0).length,12*nightSampleRate);
 assert.equal(f.sources[0].loop,true);
});

test('a solo has a built-in gain boost without overriding the slider',async()=>{
 const f=rig(),m=f.mix;
 m.toggle('window');await m.play();
 assert.equal(m.read().levels.get('pad'),40);
 assert.ok(Math.abs(f.gains[1].gain.events.at(-1)[1]-.42*.4*1.6)<1e-6);
 m.volume('pad',0);assert.equal(f.gains[1].gain.events.at(-1)[1],0);
 m.stop();
});

test('replacement keeps the old bed until cold rain is ready and preserves the timer',async()=>{
 let resolveCanopy;
 const samples=new Float32Array(30*nightSampleRate).fill(.125);
 const f=rig(undefined,url=>url.pathname.includes('canopy')?new Promise(resolve=>{resolveCanopy=resolve}):samples),m=f.mix;
 m.setTimer(15);await m.play();
 const deadline=m.read().deadline;
 assert.equal(m.applyMix({selected:['canopy'],levels:{canopy:72}}),true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sources[0].stops.length,0);
 assert.equal(f.sources[1].stops.length,0);
 resolveCanopy(samples);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sources.length,3);
 assert.ok(f.sources[0].stops[0]>=10.14);
 assert.ok(Math.abs(f.gains[3].gain.events.at(-1)[2]-10.14)<.0001);
 assert.equal(f.created(),1);
 assert.equal(m.read().deadline,deadline);
 m.stop();
});

test('rapid changes ignore a stale mix and preserve a shared layer phase',async()=>{
 let resolveCanopy;
 const samples=new Float32Array(30*nightSampleRate).fill(.125);
 const f=rig(undefined,url=>url.pathname.includes('canopy')?new Promise(resolve=>{resolveCanopy=resolve}):samples),m=f.mix;
 await m.play();f.context.currentTime=12;
 m.applyMix({selected:['canopy'],levels:{}});
 await new Promise(resolve=>setImmediate(resolve));
 m.applyMix({selected:['pad','waves'],levels:{pad:23}});
 assert.equal(f.sources.length,3);
 assert.equal(f.sources[1].stops.length,0);
 assert.equal(m.timeline().positionsMs.pad,2000);
 resolveCanopy(samples);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sources.length,3);
 assert.deepEqual([...m.read().selected],['pad','waves']);
 m.stop();
});

test('warming generates buffers off the UI thread and does not queue the full library ahead of a user choice',async()=>{
 const requests=[];
 const worker={postMessage(id){requests.push(id)},terminate(){}};
 const samples=new Float32Array(16000).fill(.15);
 const f=rig(undefined,()=>samples,()=>worker),m=f.mix;
 const finish=id=>worker.onmessage({data:{id,samples}});
 m.warm();
 assert.deepEqual(requests,['pad']);
 m.applyMix({selected:['hearth'],levels:{}});
 const playing=m.play();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(requests,['pad','hearth']);
 finish('hearth');await playing;
 assert.equal(m.read().playing,true);
 assert.equal(m.ready('hearth'),true);
 finish('pad');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(requests.slice(0,3),['pad','hearth','waves']);
 m.applyMix({selected:['guitar'],levels:{}});
 assert.equal(f.sources[0].stops.length,0,'keep current audio while the worker makes the replacement');
 finish('guitar');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.sources.length,2);
 assert.equal(f.sources[0].stops.length,1);
 m.stop();
});
