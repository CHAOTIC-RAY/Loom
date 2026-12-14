import test from 'node:test';
import assert from 'node:assert/strict';
import {pigmentDay,pigmentPalette,pigmentResult,scoreBlend,blendColor,validBlend,readPigmentDraft,pigmentSaveKey} from '../app/loom-petal-pigments-model.js';
import {sealPigmentScore,openPigmentScore} from '../app/loom-petal-pigments-pair.js';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {dailyQuietGame,validDailyScore,recordDailyGameResult,getDailyGameInsights,dailyGamesHistoryKey,clearDailyGames} from '../app/loom-daily-games-model.js';
import {datesAccess} from '../app/loom-partner-dates-client.js';
import {handlePartnerShare,PartnerShare} from '../server/partner-share.mjs';
const today=Date.parse(pigmentDay()),paintDay=offset=>{
 for(let i=offset;i<offset+8;i++){const d=pigmentDay(new Date(today+i*86400000));if(dailyQuietGame(d).id==='pigment')return d;}
};
const day=paintDay(0),goals=pigmentPalette(day).map(x=>x.drops);
test('same dated palette, three distinct reachable targets, practice stays separate',()=>{
 for(let d=1;d<=28;d++){
  const key='2026-12-'+String(d).padStart(2,'0');
  const palette=pigmentPalette(key);
  assert.deepEqual(palette,pigmentPalette(key));
  assert.equal(new Set(palette.map(x=>x.hex)).size,3);
  assert.equal(pigmentResult(key,palette.map(x=>x.drops)).total,300);
  assert.notDeepEqual(palette,pigmentPalette(key,1));
 }
 assert.equal(pigmentPalette('2026-02-31'),null);
});
test('scores preserve ratios and distinguish a mismatch; invalid blank or oversized mixes cannot win',()=>{
 assert.equal(scoreBlend([1,1,0,0,0],[6,6,0,0,0]),100);
 assert.equal(scoreBlend([1,0,0,0,0],[0,0,0,0,0]),0);
 assert.ok(scoreBlend([4,5,0,8,0],[4,5,0,9,0])>scoreBlend([4,5,0,8,0],[0,0,0,0,10]));
 assert.equal(blendColor([0,0,0,0,0]),null);
 for(const x of [[1],[1,0,5,0,-1],[1,0,5,0,40],[1,0,5,0,.5],Array(5)])assert.equal(validBlend(x),false);
 const storage={getItem:k=>k===pigmentSaveKey?JSON.stringify({day,done:[goals[0]],draft:[2,0,1,0,0]}):null};
 assert.deepEqual(readPigmentDraft(storage,day).done,[goals[0]]);
 assert.deepEqual(readPigmentDraft(storage,'2026-01-01').done,[]);
});
test('partner envelopes are purpose-, role-, pair- and day-bound',async()=>{
 const p=newShare(),a=await sealPigmentScore(p,day,'owner',goals);
 assert.equal((await openPigmentScore(p,day,'owner',a)).total,300);
 const q=newShare();
 await assert.rejects(()=>openPigmentScore(p,day,'partner',a));
 await assert.rejects(()=>openPigmentScore(q,day,'owner',a));
 await assert.rejects(()=>openPigmentScore({...p,key:q.key},day,'owner',a));
 await assert.rejects(()=>openPigmentScore(p,'2026-01-01','owner',a));
 await assert.rejects(()=>sealPigmentScore(p,day,'owner',[]));
});
test('paired daily scores remain sealed until both finish, expire at day rollover and cannot replace a first entry',async t=>{
 t.mock.method(Date,'now',()=>Date.parse(day)+1000);
 const owner=newShare(),viewer=parseCode(getCode(owner)),token=await datesAccess(viewer),state=new Map();
 let alarm;
 const obj=new PartnerShare({storage:{get:k=>structuredClone(state.get(k)),put:(k,v)=>state.set(k,structuredClone(v)),setAlarm:x=>alarm=x,deleteAll:()=>state.clear()},blockConcurrencyWhile:fn=>fn()});
 const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:k=>k,get:()=>obj}};
 const call=(action,secret,fields={},native=false)=>handlePartnerShare(new Request('https://loom.test/api/partner-share',{
  method:'POST',headers:{Origin:native?'https://loom.local':'https://loom.test','Content-Type':'application/json',...(native?{'X-Loom-Native':'1'}:{})},
  body:JSON.stringify({action,slot:owner.slot,owner:secret,...fields})}),env);
 const encrypted=await encryptUpdate(owner,{v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'});
 assert.equal((await call('publish',owner.owner,{...encrypted,protocol:2})).status,200);
 assert.equal((await call('dates-init',owner.owner,{ciphertext:token})).status,200);
 const put=async(role,blends,native=false)=>{
  const sealed=await sealPigmentScore(owner,day,role,blends);
  return call('pigment-submit',role==='owner'?owner.owner:token,{iv:sealed.iv,ciphertext:day+'.'+sealed.ciphertext},native);
 };
 assert.equal((await call('pigment-read',newShare().owner)).status,404);
 assert.deepEqual(await (await put('owner',goals)).json(),{day,submitted:true,ready:false});
 assert.deepEqual(await (await call('pigment-read',token)).json(),{day,submitted:false,ready:false});
 const shared=await (await put('partner',goals,true)).json();
 assert.equal(shared.ready,true);
 assert.equal((await openPigmentScore(viewer,day,'owner',shared.owner)).total,300);
 assert.equal((await openPigmentScore(viewer,day,'partner',shared.partner)).total,300);
 assert.deepEqual(await (await call('quiz-read',token)).json(),{day,submitted:false,ready:false});
 assert.deepEqual((await (await put('owner',goals.map(()=>[1,0,0,0,0]))).json()).owner,shared.owner);
 assert.equal((await call('pigment-submit',owner.owner,{iv:'A'.repeat(16),ciphertext:day+'.'+'B'.repeat(257)})).status,400);
 assert.equal((await call('pigment-submit',owner.owner,{iv:'A'.repeat(16),ciphertext:'1999-01-01.'+'B'.repeat(90)})).status,409);
 assert.ok(alarm<=Date.parse(day)+86400000);
 const expired=state.get('share');expired.pigment.until=1;state.set('share',expired);
 await obj.alarm();assert.equal(state.get('share').pigment,undefined);
 assert.equal((await call('revoke',owner.owner)).status,200);
 assert.equal((await call('pigment-read',token)).status,404);
});

test('daily rotation is deterministic, avoids adjacent repeats and has four challenges per block',()=>{
 const base=19200;
 for(let block=0;block<100;block++){
  const start=base+4*block;
  const palette=Array.from({length:5},(_,i)=>dailyQuietGame(pigmentDay(new Date(86400000*(start+i)))));
  assert.equal(new Set(palette.slice(0,4).map(x=>x.id)).size,4);
  assert.ok(palette.every((x,i)=>i===0||palette[i-1].id!==x.id));
  assert.deepEqual(palette[2],dailyQuietGame(palette[2].day));
  assert.ok(validDailyScore(palette[2],30));
  assert.equal(validDailyScore(palette[2],-1),false);
 }
});
test('scores are bound to the scheduled game and both result types remain isolated',async()=>{
 const stamp=Array.from({length:4},(_,i)=>pigmentDay(new Date(today+i*86400000))).find(d=>dailyQuietGame(d).id!=='pigment');
 const game=dailyQuietGame(stamp),p=newShare();
 const score=await sealPigmentScore(p,stamp,'owner',{game:game.id,score:17,notes:'not shared'});
 assert.deepEqual(await openPigmentScore(p,stamp,'owner',score),{game:game.id,total:17});
 await assert.rejects(sealPigmentScore(p,stamp,'owner',goals));
 await assert.rejects(sealPigmentScore(p,stamp,'owner',{game:'pigment',score:5}));
 await assert.rejects(sealPigmentScore(p,day,'owner',{game:game.id,score:17}));
});

test('Daily Games insights count completed challenges for the current role over the last seven days',()=>{
 const makeStorage=()=>{
  const data=new Map();
  return {data,getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 };
 const owner=makeStorage(),reader=makeStorage();
 const now='2026-12-12',older='2026-12-05',mid='2026-12-07',tomorrow='2026-12-13';
 for(const stamp of [now,mid,older,tomorrow])assert.ok(recordDailyGameResult(dailyQuietGame(stamp),15,{storage:owner}));
 assert.equal(recordDailyGameResult(dailyQuietGame(now),16,{storage:owner}),false,'replays do not overwrite a first result');
 assert.equal(recordDailyGameResult(dailyQuietGame(now),-1,{storage:reader}),false);
 assert.equal(recordDailyGameResult({...dailyQuietGame(now),id:'not-scheduled'},15,{storage:reader}),false);
 const stats=getDailyGameInsights(now,{storage:owner});
 assert.equal(stats.completed,2);
 assert.equal(stats.today.score,15);
 assert.deepEqual(stats.recent.map(x=>x.day),[now,mid]);
 assert.equal(getDailyGameInsights(now,{storage:reader}).completed,0);
 for(const settings of [{discreet:true},{demo:true}])assert.equal(getDailyGameInsights(now,{storage:owner,settings}).completed,0);
 const disk=owner.data.get(dailyGamesHistoryKey);
 assert.deepEqual(Object.keys(JSON.parse(disk)[0]).sort(),['day','id','score']);
 assert.equal(clearDailyGames(owner),true);
 assert.equal(getDailyGameInsights(now,{storage:owner}).completed,0);
 owner.setItem(dailyGamesHistoryKey,'corrupt');
 assert.equal(getDailyGameInsights(now,{storage:owner}).completed,0);
});
