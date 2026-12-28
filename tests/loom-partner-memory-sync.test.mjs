import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {groupMemories,validateMemoryJPEG,memoryScope,memoryDay,localMemoryGallery} from '../app/loom-partner-memory-store.js';
import {createPartnerMemorySync} from '../app/loom-partner-memory-sync.js';
const blob=new Blob([await readFile(new URL('./fixtures/partner-memory-canvas.jpg',import.meta.url))],{type:'image/jpeg'});
const incoming={id:'baddcafe-3445-4a44-8a45-2aaa12345678',direction:'received',createdAt:Date.now(),blob};
const sent={id:'baddcafe-3445-4a44-8a45-2bbb12345678',direction:'sent',createdAt:Date.now()+1234,blob};
test('disconnected albums can view and remove local copies only in the saved role and connection',async()=>{
 const slot='0123456789abcdefghijuz';
 for(const role of ['owner','partner']){
  const scope=role+':'+slot,other=role==='owner'?'partner':'owner';
  let rows=[{...incoming,scope},{...sent,scope,kind:'clip'},{...sent,scope:other+':'+slot},{...incoming,scope:role+':abcdefghijklmnopqrstuv'}];
  const store={
   async list(value){assert.equal(value,scope);return rows},
   async remove(value,id){assert.equal(value,scope);rows=rows.filter(row=>row.scope!==value||row.id!==id)}
  };
  const album=localMemoryGallery({role,getPair:()=>null,getHistorySlot:()=>slot,store});
  assert.deepEqual(Object.keys(album).sort(),['list','remove','scope']);
  assert.deepEqual(await album.list(),rows.slice(0,2));
  const remaining=await album.remove(incoming.id);
  assert.deepEqual(remaining,[rows[0]]);
  assert.equal(rows.length,3);
 }
});
test('local history is unavailable with an active link and rejects a changed scope during a read',async()=>{
 const slot='0123456789abcdefghijuz';
 let pair=null;
 const config={role:'partner',getPair:()=>pair,getHistorySlot:()=>slot,store:{
  async list(){pair={slot:'abcdefghijklmnopqrstuv'};return [{...sent,scope:'partner:'+slot}]},
  async remove(){assert.fail('stale gallery tried to remove a photo')}
 }};
 assert.equal(localMemoryGallery({...config,getHistorySlot:()=>null}),null);
 const album=localMemoryGallery(config);
 await assert.rejects(album.list(),/changed/);
 assert.equal(album.scope(),null);
 assert.equal(localMemoryGallery(config),null);
 await assert.rejects(album.remove(sent.id),/changed/);
});
const ready={enabled:true,partnerEnabled:true,ready:true};
function setup(){
 const log=[],prefs=new Map(),photos=new Map();
 let pair={slot:'0123456789abcdefghijuz',key:'test-key'},state=ready,opened=true,widget=true,saveFail=false;
 const store={
  async save(scope,row){log.push('save:'+row.direction);if(saveFail)throw Error('disk full');photos.set(row.id,{...row,scope});},
  async list(scope){return [...photos.values()].filter(x=>x.scope===scope).sort((a,b)=>b.createdAt-a.createdAt)},
  async remove(scope,id){log.push('remove');photos.delete(id)}
 };
 const client={
  async status(){if(state instanceof Error)throw state;return state},
  async enable(){state=ready},
  async disable(){state={enabled:false,partnerEnabled:true,ready:false}},
  async receive(){log.push('receive');return [incoming]},
  async ack(){log.push('ack')},
  async send({id}){log.push('send');return {id,createdAt:sent.createdAt}}
 };
 const native={partnerMemoryWidgetInstalled:()=>widget,setPartnerMemoryWidgetPhoto:value=>{log.push('widget:'+value);return true}};
 const sync=createPartnerMemorySync({role:'owner',getPair:()=>opened?pair:null,client,store,native,toThumbnail:async()=> 'latest-received',
  storage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)}});
 return {sync,log,photos,changeState:s=>{state=s},open:val=>{opened=val},hideWidget:()=>widget=false,storageFails:()=>saveFail=true};
}
test('groups sent and received photos under the same local day without mixing identities',()=>{
 assert.notEqual(memoryScope('owner',{slot:'0123456789abcdefghijuz'}),memoryScope('partner',{slot:'0123456789abcdefghijuz'}));
 assert.equal(memoryScope('owner',{slot:'x'}),null);
 const stamp=new Date(2026,11,10,12).getTime();
 assert.equal(memoryDay(stamp),'2026-12-10');
 const [day]=groupMemories([{...incoming,createdAt:stamp},{...sent,createdAt:stamp+100}]);
 assert.equal(day.day,'2026-12-10');assert.equal(day.sent[0].id,sent.id);assert.equal(day.received[0].id,incoming.id);
});
test('rejects non-JPEG and truncated byte streams before saving',async()=>{
 assert.equal(await validateMemoryJPEG(blob),blob);
 await assert.rejects(validateMemoryJPEG(new Blob(['wrong'],{type:'image/png'})));
 await assert.rejects(validateMemoryJPEG(blob.slice(0,-2,'image/jpeg')));
});
test('copy is saved before acknowledgement and widget never shows an outgoing photo',async()=>{
 const s=setup();assert.equal(s.sync.mayAutoSync(),false);
 await s.sync.send(blob,sent.id);
 await s.sync.pull();
 assert.deepEqual(s.log,['send','save:sent','receive','save:received','ack','widget:latest-received']);
 assert.equal(s.sync.mayAutoSync(),true);
 assert.equal(s.photos.get(sent.id).createdAt,sent.createdAt);
});
test('a storage failure never acknowledges or exposes the new widget photo',async()=>{
 const s=setup();s.storageFails();
 await assert.rejects(s.sync.pull(),/disk full/);
 assert.deepEqual(s.log,['receive','save:received']);
});
test('postcard privacy and revoked connections clear widget but retain the device gallery',async()=>{
 const s=setup();
 await s.sync.pull();
 s.sync.setHideWidget(true);
 await s.sync.pull();
 assert.equal(s.log.at(-1),'widget:');
 assert.equal(s.photos.size,1);
 s.changeState(Object.assign(new Error('gone'),{status:404}));
 await assert.rejects(s.sync.pull(),/gone/);
 assert.equal(s.log.at(-1),'widget:');assert.equal(s.sync.mayAutoSync(),false);
 assert.equal(s.photos.size,1);
});
