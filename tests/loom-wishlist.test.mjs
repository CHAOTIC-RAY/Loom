import test from 'node:test';
import assert from 'node:assert/strict';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {createWishlistClient,datesAccess,createPartnerDatesClient} from '../app/loom-partner-dates-client.js';
import {normalizeWish,privateWishlist} from '../app/loom-wishlist-model.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';

async function fixture(){
 const owner=newShare(),partner=parseCode(getCode(owner)),records=new Map(),messages=[];
 const storage={get:k=>structuredClone(records.get(k)),put:(k,v)=>records.set(k,structuredClone(v)),delete:k=>records.delete(k),deleteAll:()=>records.clear(),setAlarm(){}};
 let previous=Promise.resolve();
 const share=new PartnerShare({storage,blockConcurrencyWhile(f){previous=previous.then(f);return previous}});
 const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:id=>id,get:()=>share}};
 async function call(body){
  messages.push(body);
  return handlePartnerShare(new Request('https://loom.test/api/partner-share',{method:'POST',
   headers:{Origin:'https://loom.test','Content-Type':'application/json'},body:JSON.stringify(body)}),env);
 }
 async function exchange(action,p,fields={}){
  const token=['dates-read','dates-write'].includes(action)?p.access:p.owner||p.access;
  const result=await call({action,slot:p.slot,owner:token,...fields});
  if(result.status===412)throw Object.assign(Error('not ready'),{code:'not-ready'});
  if(!result.ok)throw Error(String(result.status));
  return result.json();
 }
 await exchange('publish',owner,{protocol:2,...await encryptUpdate(owner,{v:2,day:'2026-12-16',cycleDay:null,stage:null,energy:null})});
 const client=role=>createWishlistClient({role,getPair:()=>role==='owner'?owner:partner,exchange});
 return {a:client('owner'),b:client('partner'),exchange,call,owner,partner,records,messages};
}
test('private wishes stay on this device through linking and are never accepted as shared edits',async()=>{
 const rows=new Map(),storage={getItem:key=>rows.get(key),setItem:(key,value)=>rows.set(key,value)};
 for(const role of ['owner','partner']){
  const mine=privateWishlist(role,storage),other=privateWishlist(role==='owner'?'partner':'owner',storage);
  const [wish]=await mine.add({title:'A surprise',category:'Gift',note:'Private note'});
  assert.deepEqual(other.read(),[]);
  const {a,b,messages}=await fixture(),linked=role==='owner'?a:b;
  await a.read();
  assert.deepEqual(await linked.read(),[]);
  const count=messages.length;
  await assert.rejects(linked.toggle(wish),/Refresh/);
  await assert.rejects(linked.edit(wish,{title:'Changed'}),/Refresh/);
  const [updated]=await mine.edit(wish,{title:'A private surprise',category:'Gift'});
  assert.equal(updated.title,'A private surprise');
  await assert.rejects(mine.remove(wish),/changed/);
  const [done]=await mine.toggle(updated);
  assert.equal(done.done,true);
  const reopened=privateWishlist(role,storage);
  assert.deepEqual(reopened.read(),[done]);
  const [open]=await reopened.toggle(done);
  assert.equal(open.done,false);
  assert.deepEqual(await mine.remove(open),[]);
  assert.equal(messages.length,count);
 }
});
test('damaged or full storage cannot be reported as a successful private save',async()=>{
 const damaged=privateWishlist('owner',{getItem:()=>'{',setItem:()=>assert.fail()});
 await assert.rejects(damaged.add({title:'Idea'}),/Could not read/);
 const full=privateWishlist('partner',{getItem:()=>null,setItem:()=>{throw Error()}});
 await assert.rejects(full.add({title:'Idea'}),/Could not save/);
});
test('wish payload is opt-in, trimmed and accepts only full HTTPS links',()=>{
 assert.deepEqual(normalizeWish({title:'  New  book ',journal:'private'}),{title:'New book',note:'',link:''});
 for(const link of ['data:text/plain,hello','javascript:alert(1)','http://example.com','https://me:pass@example.com','https://','https://ABC\\oops','https://example.com/ a']){
  assert.throws(()=>normalizeWish({title:'Book',link}));
 }
 for(const item of [{},{title:'  '},{title:'x'.repeat(101)},{title:'Book',note:'x'.repeat(501)},{title:'Book',link:'https://example.com/'+'a'.repeat(1000)}]){
  assert.throws(()=>normalizeWish(item));
 }
});
test('owner initializes, both people contribute, either checks off or reopens, only authors edit or delete',async()=>{
 const {a,b,owner,partner,exchange,records,messages,call}=await fixture();
 assert.deepEqual(await a.read(),[]);
 const wishlist={title:'Visit the botanical garden',note:'The pink lilies',link:'https://example.com/travel',category:'Someday'};
 assert.throws(()=>normalizeWish({...wishlist,category:'invalid'}),/category/);
 const [first]=await a.add({...wishlist,logs:'do not send'});
 assert.equal(first.author,'owner');assert.equal(first.done,false);assert.equal(first.logs,undefined);assert.equal(first.category,'Someday');
 assert.deepEqual(await b.read(),[first]);
 const [done]=await b.toggle(first);
 assert.equal(done.done,true);
 const [edited]=await a.edit(done,{...wishlist,title:'Read together'});
 assert.equal(edited.done,true);assert.equal(edited.createdAt,first.createdAt);
 assert.equal((await a.toggle(edited))[0].done,false);
 const items=await b.add({title:'Start a herb garden'});
 const other=items.find(w=>w.author==='partner');
 assert.equal((await a.read()).length,2);
 await assert.rejects(a.remove(other),/Only the person/);
 await assert.rejects(b.edit(edited,wishlist),/Only the person/);
 const raw={owner:owner.owner,slot:partner.slot};
 assert.equal((await call({...raw,action:'wishlist-remove',ciphertext:other.id+'.1'})).status,403);
 assert.equal((await call({...raw,action:'wishlist-write',ciphertext:other.id+'.1.'+'x'.repeat(30),iv:'x'.repeat(16)})).status,403);
 assert.deepEqual(await createPartnerDatesClient({getPair:()=>owner,exchange}).read(),[]);
 const relay=JSON.stringify([messages,...records.values()]);
 for(const word of [...Object.values(wishlist),'Start a herb garden','Read together','do not send',owner.key])assert.ok(!relay.includes(word));
 const remaining=await b.remove(other);
 assert.equal(remaining.length,1);
 assert.deepEqual(await a.remove(remaining[0]),[]);
});
test('simultaneous additions survive, conflicting changes fail, deleted wishes stay deleted',async()=>{
 const {a,b}=await fixture();
 await a.read();
 await Promise.all([a.add({title:'One'}),b.add({title:'Two'})]);
 const entries=await a.read();
 assert.equal(entries.length,2);
 const mine=entries.find(x=>x.author==='owner');
 const results=await Promise.allSettled([a.edit(mine,{title:'Edited'}),b.toggle(mine)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.match(results.find(r=>r.status==='rejected').reason.message,/409/);
 await assert.rejects(a.remove(mine),/409/);
 const updated=(await a.read()).find(x=>x.author==='owner');
 await a.remove(updated);
 await assert.rejects(a.edit(updated,{title:'Stale'}),/409/);
 await assert.rejects(b.toggle(updated),/409/);
 assert.equal((await b.read()).length,1);
});
test('relay validates author credentials, payload and scope, revoke clears wishlist',async()=>{
 const {a,b,call,owner,records,exchange}=await fixture();
 const [entry]=await a.add({title:'Café'});
 const raw={slot:owner.slot,owner:await datesAccess(owner)};
 assert.equal((await call({...raw,action:'wishlist-read',owner:newShare().owner})).status,404);
 assert.equal((await call({...raw,action:'wishlist-read',note:'text'})).status,400);
 for(const [action,ciphertext] of [['wishlist-remove',entry.id+'.0'],['wishlist-write',entry.id+'.1.text'],['wishlist-toggle',entry.id+'.0.'+'x'.repeat(28)]]){
  assert.equal((await call({...raw,action,ciphertext,...(action==='wishlist-remove'?{}:{iv:'x'.repeat(16)})})).status,400);
 }
 const list=records.get('wishlist');
 list[0].author='partner';
 await assert.rejects(b.read(),/Could not open/);
 await exchange('revoke',owner);
 assert.equal(records.has('wishlist'),false);
 await assert.rejects(a.read(),/404/);
});
test('an unlinked or changed pair cannot submit a stale draft',async()=>{
 const {owner,exchange}=await fixture();
 let current=owner;
 const client=createWishlistClient({role:'owner',getPair:()=>current,exchange});
 assert.equal(client.connected(),true);
 current=newShare();
 assert.equal(client.connected(),false);
 await assert.rejects(client.add({title:'Never send'}),/connection changed/);
 current=null;
 const offline=createWishlistClient({role:'owner',getPair:()=>current,exchange});
 await assert.rejects(offline.read(),/Connect/);
});
