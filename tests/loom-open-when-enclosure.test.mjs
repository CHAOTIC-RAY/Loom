import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {createPartnerMemoriesClient} from '../app/loom-partner-memories-client.js';
import {enclosureActions,enclosureMaxBytes,openOpenWhenEnclosure,readOpenWhenEnclosureTheme,sealOpenWhenEnclosure} from '../app/loom-open-when-enclosure.js';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {expirePartnerMoments} from '../server/partner-moments.mjs';
const photoBytes=await readFile(new URL('./fixtures/partner-memory-canvas.jpg',import.meta.url));
const photo=new Blob([photoBytes],{type:'image/jpeg'});
const origin='https://loom.test';
const req=(route,body,headers={})=>new Request(origin+'/api/'+route,{method:'POST',headers:{
 Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const id=()=>crypto.randomUUID();
function mutateBody(envelope){
 const p=envelope.ciphertext.split('.');
 const content=p[2];
 p[2]=(content[0]==='A'?'B':'A')+content.slice(1);
 return {...envelope,ciphertext:p.join('.')};
}
test('theme preflight cannot reveal note or image, and payload authenticates direction, slot and id',async()=>{
 const a=newShare(),assetId=id(),note='Private enclosure test';
 for(const sender of ['owner','partner']){
  const packet=await sealOpenWhenEnclosure(a,sender,assetId,{theme:'hard-day',note,attachment:{kind:'doodle',blob:photo}});
  assert.equal(JSON.stringify(packet).includes(note),false);
  assert.equal(JSON.stringify(packet).includes('hard-day'),false);
  assert.equal(await readOpenWhenEnclosureTheme(a,sender,assetId,packet),'hard-day');
  await assert.rejects(readOpenWhenEnclosureTheme(a,sender,assetId,mutateBody(packet)),/Could not verify/);
  await assert.rejects(openOpenWhenEnclosure(a,sender,assetId,mutateBody(packet)),/Could not verify/);
  await assert.rejects(openOpenWhenEnclosure(a,sender,id(),packet));
  await assert.rejects(openOpenWhenEnclosure(a,sender==='owner'?'partner':'owner',assetId,packet));
  await assert.rejects(openOpenWhenEnclosure(newShare(),sender,assetId,packet));
  const opened=await openOpenWhenEnclosure(a,sender,assetId,packet);
  assert.equal(opened.note,note);assert.equal(opened.attachment.kind,'doodle');
  assert.deepEqual(Buffer.from(await opened.attachment.blob.arrayBuffer()),photoBytes);
 }
});
test('reject EXIF, route cap abuse, alternate media types and oversized attachments',async()=>{
 const pair=newShare(),assetId=id();
 const send=(blob,kind='photo')=>sealOpenWhenEnclosure(pair,'owner',assetId,{theme:'hard-day',note:'c',attachment:{kind,blob}});
 const exif=Buffer.concat([photoBytes.subarray(0,2),Buffer.from([255,225,0,8,69,120,105,102,0,0]),photoBytes.subarray(2)]);
 await assert.rejects(send(new Blob([exif],{type:'image/jpeg'})),/prepared/);
 await assert.rejects(send(new Blob([Buffer.alloc(enclosureMaxBytes+1)],{type:'image/jpeg'})),/48 KiB/);
 await assert.rejects(send(photo,'clip'));
 await assert.rejects(send(new Blob([photoBytes],{type:'image/png'})));
});
const fixture=async()=>{
 const p=newShare(),paired=parseCode(getCode(p)),db=new Map();let alarm=null;
 const store={get:k=>structuredClone(db.get(k)),put:(k,v)=>db.set(k,structuredClone(v)),delete:k=>db.delete(k),
  deleteAll:()=>db.clear(),getAlarm:()=>alarm,setAlarm:v=>alarm=v};
 const relay=new PartnerShare({storage:store,blockConcurrencyWhile:f=>f()});
 const env={LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:slot=>slot,get:slot=>{assert.equal(slot,p.slot);return relay;}}};
 const state=await encryptUpdate(p,{v:2,day:'2026-12-12',cycleDay:null,stage:null,energy:null});
 assert.equal((await handlePartnerShare(req('partner-share',{action:'publish',slot:p.slot,owner:p.owner,protocol:2,...state}),env)).status,200);
 const requests=[];
 const exchange=async(actionPair, pair, owner, fields={})=>{
  requests.push(actionPair);
  const r=await handlePartnerPhotos(req('partner-photos',{action:actionPair,slot:pair.slot,owner,...fields}),env);
  const data=await r.json();
  if(!r.ok)throw Object.assign(Error(data.error),{code:data.error,status:r.status});
  return data;
 };
 const a=createPartnerMemoriesClient({getPair:()=>p,exchange}),b=createPartnerMemoriesClient({getPair:()=>paired,exchange});
 const raw=(action,fields={})=>handlePartnerPhotos(req('partner-photos',{action,slot:p.slot,owner:p.owner,...fields}),env);
 const revoke=()=>handlePartnerShare(req('partner-share',{action:'revoke',slot:p.slot,owner:p.owner}),env);
 await a.enable();return {p,a,b,db,raw,revoke,requests,store};
};
test('production web relay: mutual choice, both directions, gallery isolation, idempotent send and ACK',async()=>{
 const f=await fixture(),next=id(),text='Not visible until the recipient opens this.',draft=await f.a.prepareEnclosure(next,{theme:'small-win',note:text,attachment:{kind:'photo',blob:photo}});
 await assert.rejects(f.a.sendEnclosure(draft),error=>error.status===412);
 await f.b.enable();
 const sent=await f.a.sendEnclosure(draft);
 assert.deepEqual(await f.a.sendEnclosure(draft),sent);
 assert.deepEqual(await f.a.receiveEnclosures(),[]);
 assert.deepEqual(await f.b.receiveMoments(),[]);
 assert.deepEqual(await f.b.receive(),[]);
 assert.equal((await f.raw('photos-moment-enclosure-read',{ciphertext:next})).status,404);
 assert.equal((await f.raw('photos-moment-read',{ciphertext:next})).status,404);
 assert.equal((await f.raw('photos-read',{ciphertext:next})).status,404);
 assert.ok(f.db.has('open-when-sealed:'+next));
 const recv=(await f.b.receiveEnclosures())[0];
 assert.equal(recv.theme,'small-win');
 assert.equal(Object.hasOwn(recv,'data'),false);
 assert.equal(JSON.stringify(recv).includes(text),false);
 await f.b.ackEnclosure(recv.id);await f.b.ackEnclosure(recv.id);
 assert.equal(f.db.has('open-when-sealed:'+next),false);
 assert.equal((await f.b.openEnclosure(recv)).note,text);
 assert.equal((await f.a.openEnclosure(sent)).note,text);
 assert.equal(f.requests.includes('photos-send'),false);
 const reverse=await f.b.prepareEnclosure(id(),{theme:'hard-day',note:'Other direction',attachment:{kind:'doodle',blob:photo}});
 await f.b.sendEnclosure(reverse);
 assert.equal((await f.a.openEnclosure((await f.a.receiveEnclosures())[0])).attachment.kind,'doodle');
});
test('dedicated limits and relay opt-out/revoke/expiry remove undelivered media',async()=>{
 const f=await fixture();await f.b.enable();
 const media=async()=>{const media=await f.a.prepareEnclosure(id(),{theme:'miss-me',note:'Photo',attachment:{kind:'photo',blob:photo}});return f.a.sendEnclosure(media);};
 const note=await media();
 const tooLarge=id()+'.'+'B'.repeat(71_000);
 assert.equal((await f.raw(enclosureActions.send,{iv:'A'.repeat(16),ciphertext:tooLarge})).status,400);
 assert.equal((await f.raw('photos-moment-send',{iv:'A'.repeat(16),ciphertext:note.id+'.open-when.'+note.envelope.ciphertext})).status,400);
 await f.b.disable();assert.equal(f.db.has('open-when-sealed:'+note.id),false);
 await f.b.enable();const waiting=await media();assert.ok(f.db.has('open-when-sealed:'+waiting.id));
 await expirePartnerMoments(f.store,Date.now()+3*86_400_000+1000);
 assert.equal(f.db.has('open-when-sealed:'+waiting.id),false);
 const revoked=await media();await f.revoke();assert.equal(f.db.has('open-when-sealed:'+revoked.id),false);
 assert.deepEqual(await f.b.receiveEnclosures(),[]);
});
