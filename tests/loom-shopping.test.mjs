import test from 'node:test';
import assert from 'node:assert/strict';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {shoppingClient,changeCart,parsePrice,totals,emptyCart,lastBuy} from '../app/loom-shopping-model.js';
import {saveDisconnectedHistory,disconnectedHistory} from '../app/loom-partner-relink.js';

const storage=()=>{
 const db=new Map();
 return {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
};
const milk={type:'add',name:'Milk 1 L',qty:2};
test('prices use cents, including zero and empty amounts, without rounding invalid text',()=>{
 assert.equal(parsePrice(' 24,50 '),2450);
 assert.equal(parsePrice('0.1'),10);assert.equal(parsePrice('0'),0);assert.equal(parsePrice(''),null);
 for(const bad of ['-2','1.234','0x12','Infinity','4e5','10000000'])assert.throws(()=>parsePrice(bad));
});
test('finishing moves only purchased items, reuses last known prices and keeps unknown totals explicit',()=>{
 let c=changeCart(emptyCart(),milk);
 const step=action=>c=changeCart(c,action);
 const first=c.items[0].id;
 assert.throws(()=>step({...milk,name:'  milk   1 l '}));
 step({type:'buy',id:first,price:2450,store:'Island Market'});
 assert.equal(totals(c).spent,4900);
 step({type:'undo',id:first});assert.equal(totals(c).spent,0);
 step({type:'buy',id:first,price:2450,store:'Island Market'});
 step({...milk,name:'Tea'});step({type:'finish'});
 step({...milk,name:'milk 1 l',qty:3});
 assert.deepEqual(totals(c),{spent:0,remaining:7350,unknown:1,unpriced:0});
 step({type:'buy',id:c.items[1].id,price:null,store:'Other store'});
 assert.equal(totals(c).unpriced,1);step({type:'finish'});
 assert.deepEqual(lastBuy(c,'MILK 1 L'),{price:2450,store:'Island Market'});
 assert.throws(()=>step({type:'currency',currency:'EUR'}));
 step({type:'clear-history'});assert.equal(lastBuy(c,'milk 1 l').price,null);
});
test('personal lists persist separately by role and reject concurrent edits',async()=>{
 const db=storage(),local=role=>shoppingClient({role,storage:db});
 const owner=local('owner'),before=await owner.read();
 await owner.save(before,milk);
 await assert.rejects(owner.save(before,milk),{code:'conflict'});
 assert.equal((await local('owner').read()).cart.items.length,1);
 assert.equal((await local('partner').read()).cart.items.length,0);
});
test('encrypted two-way shopping, next-trip totals, stale revisions, link changes and disconnect',async()=>{
 const pair=newShare(),reader=parseCode(getCode(pair)),state=new Map(),db=storage();
 const instance=new PartnerShare({blockConcurrencyWhile:f=>f(),storage:{get:k=>state.get(k),put:(k,v)=>state.set(k,v),delete:k=>state.delete(k),setAlarm(){},deleteAll:()=>state.clear()}});
 const env={LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:()=>instance}};
 const call=body=>handlePartnerShare(new Request('https://loom.test/api/partner-share',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://loom.test'},body:JSON.stringify(body)}),env);
 const exchange=async(action,p,fields)=>{
  const res=await call({action,slot:p.slot,owner:action==='dates-init'?p.owner:p.access,...fields});
  if(!res.ok)throw Object.assign(Error(String(res.status)),{code:res.status===412?'not-ready':res.status===409?'conflict':'expired'});
  return res.json();
 };
 const snapshot=await encryptUpdate(pair,{v:2,day:'2026-12-28',cycleDay:null,stage:null,energy:null});
 assert.equal((await call({action:'publish',slot:pair.slot,owner:pair.owner,protocol:2,...snapshot})).status,200);
 let current=reader;
 const a=shoppingClient({role:'owner',getPair:()=>pair,exchange,storage:storage()});
 const b=shoppingClient({role:'partner',getPair:()=>current,exchange,storage:db});
 const blank=await a.read(),view=await a.save(blank,milk);
 const next=await b.read();assert.deepEqual(next,view);
 const bought=await b.save(next,{type:'buy',id:next.cart.items[0].id,price:2450,store:'Island Market'});
 await assert.rejects(a.save(view,{...milk,name:'Tea'}),{code:'conflict'});
 assert.equal(totals((await a.read()).cart).spent,4900);
 const finished=await b.save(bought,{type:'finish'});
 const repeat=await a.save(finished,milk);
 assert.equal(totals(repeat.cart).remaining,4900);
 assert.doesNotMatch(JSON.stringify([...state.values()]),/Milk|Island Market/);
 assert.equal((await call({action:'shopping-read',slot:pair.slot,owner:newShare().owner})).status,404);
 assert.equal((await call({action:'shopping-write',slot:pair.slot,owner:pair.owner,iv:'bad',ciphertext:'1.foo'})).status,400);
 assert.equal(state.get('share').calendar,undefined);
 await saveDisconnectedHistory(reader,()=>true,db);
 assert.equal((await disconnectedHistory('partner',db))[0].shopping[0].past[0].price,2450);
 current=parseCode(getCode(newShare()));
 await assert.rejects(b.read(),/Connection changed/);
 assert.equal((await call({action:'revoke',slot:pair.slot,owner:pair.owner})).status,200);
 assert.equal(state.has('shopping'),false);await assert.rejects(a.read(),/404/);
});
