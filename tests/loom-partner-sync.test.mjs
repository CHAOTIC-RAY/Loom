import assert from 'node:assert/strict';
import test from 'node:test';
import {startPartnerForegroundSync} from '../app/loom-partner-sync.js';

function clocks(){
 let now=0,next=0;
 const jobs=new Map(),win=new EventTarget(),doc=new EventTarget();
 win.navigator={onLine:true};doc.hidden=false;
 const opt={win,doc,now:()=>now,random:()=>.5,later:(fn,delay)=>{jobs.set(++next,{fn,at:now+delay});return next},cancel:id=>jobs.delete(id)};
 const fire=(target,name)=>target.dispatchEvent(new Event(name));
 async function go(to){
  for(;;){
   const job=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];
   if(job?.[1].at>to||!job)break;
   now=job[1].at;jobs.delete(job[0]);await job[1].fn();
  }
  now=to;
 }
 return {opt,win,doc,go,fire,jobs};
}

test('foreground sync is bounded even with repeated focus and resumes on reconnect',async()=>{
 const {opt,win,doc,go,fire,jobs}=clocks(),hits=[];
 const sync=startPartnerForegroundSync(()=>hits.push(opt.now()),opt);
 await go(0);assert.deepEqual(hits,[0]);
 for(let i=0;i<25;i++)fire(win,'focus');
 await go(8999);assert.equal(hits.length,1);
 await go(9000);assert.deepEqual(hits,[0,9000]);
 doc.hidden=true;fire(doc,'visibilitychange');
 await go(40_000);assert.equal(hits.length,2);assert.equal(jobs.size,0);
 win.navigator.onLine=false;doc.hidden=false;fire(doc,'visibilitychange');
 await go(50_000);assert.equal(hits.length,2);
 win.navigator.onLine=true;fire(win,'online');
 await go(50_000);assert.deepEqual(hits,[0,9000,50_000]);
 sync.stop();fire(win,'focus');await go(100_000);assert.equal(hits.length,3);
});

test('rate limits are respected across visibility, focus and online events',async()=>{
 const {opt,win,doc,go,fire}=clocks(),hits=[];
 const sync=startPartnerForegroundSync(()=>{
  hits.push(opt.now());
  if(hits.length===1)throw Object.assign(Error('rate limited'),{code:'rate-limited'});
 },opt);
 await go(0);assert.equal(hits.length,1);
 await go(30_000);fire(win,'focus');fire(win,'online');fire(doc,'visibilitychange');
 await go(60_999);assert.equal(hits.length,1);
 await go(61_000);assert.deepEqual(hits,[0,61_000]);
 sync.stop();
});
