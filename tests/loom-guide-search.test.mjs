import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mapCatalog} from '../app/knowledge-library.js';
import {buildGuideIndex,cachedGuide,isPrivateGuideQuery,searchGuideIndex,searchLoomGuides,syncGuideSearchCache} from '../app/loom-guide-search.js';

const original=JSON.parse(await readFile(new URL('../knowledge/catalog.json',import.meta.url),'utf8'));
const active=mapCatalog(original);
const now=Date.parse('2026-12-11T12:00:00Z');
const none={authoritative:false};
const storageMock=()=>{
 const data=new Map();
 return { getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),dump:()=>[...data] };
};
const matches=(input,options={})=>searchLoomGuides(input,{active,refresh:none,storage:storageMock(),...options});

test('looks up stable IDs exactly and has curated high-signal synonym matches',()=>{
 for(const [text,id] of [
  ['cycle-days','cycle-days'],['ID:cycle-basics','cycle-basics'],['#pcos-pmos-basics','pcos-pmos-basics'],
  ['period pain','cramps'],['heavy menstrual bleeding','heavy'],['PMOS','pcos-pmos-basics'],
  ['premenstrual syndrome','mood-and-cycle'],['progestogen only','mini'],
  ['sexual desire','changes-in-sex-drive'],['late period','changes'],
 ]){
  const found=matches(text);
  assert.equal(found[0]?.id,id,text);
  assert.ok(found[0].sourceLabel);
  assert.ok(found[0].tags.length);
  assert.equal(found[0].reviewLabel,'Not clinically reviewed');
 }
 assert.deepEqual(matches('id:period'),[]);
 assert.deepEqual(matches('zucchini recipe'),[]);
 assert.deepEqual(matches('is there a guide'),[]);
});

test('private and log-shaped searches do not index personal data or get written to storage',()=>{
 const storage=storageMock();
 for(const text of ['what is my latest flow','did I take the mini pill?', 'log pill today: taken',
  'what did i note on 2026-12-10?', 'cycle alice@example.org']){
  assert.equal(isPrivateGuideQuery(text),true,text);
  assert.deepEqual(matches(text,{storage}),[]);
 }
 assert.deepEqual(storage.dump(),[]);
});

test('ranking is deterministic and yields a single record per ID with bundled precedence',()=>{
 const base=buildGuideIndex({active});
 const rev=buildGuideIndex({active:[...active].reverse()});
 assert.deepEqual(searchGuideIndex('cycle tracking',base),searchGuideIndex('cycle tracking',rev));
 const duplicate={...active[0],id:'cycle-days'};
 const index=buildGuideIndex({active:[...active,duplicate]});
 assert.equal(searchGuideIndex('cycle-days',index)[0].title,'Counting cycle days');
 assert.equal(index.size,base.size);
});

test('former link-only sources resolve as original Loom guides with searchable legacy IDs',()=>{
 for(const [query,expected] of [
  ['NCAH','ncah-book'],['married life','marriage-communication-book'],
  ['intimacy','sexual-health-communication-book'],['endometriosis','endometriosis-book'],
  ['perimenopause','perimenopause-book'],['emotional intimacy','emotional-intimacy-book'],
 ]){
  const source=matches('id:'+expected)[0];
  assert.equal(source?.type,'guide',query);
  assert.equal(source?.reviewLabel,'Not clinically reviewed');
  assert.equal(source?.source,undefined);
  assert.ok(matches(query).some(hit=>hit.type==='guide'),query);
 }
});

test('public reviewed cache carries origin metadata and expires without allowing stale claims',()=>{
 const storage=storageMock();
 const row={...active[0],status:'Reviewed educational summary.'};
 const refresh={authoritative:true,remoteIds:[row.id],replacedIds:[],checkedAt:now-1000};
 const result=matches(row.id,{active:[row],refresh,storage,now})[0];
 assert.equal(result.savedOffline,false);
 assert.equal(result.reviewLabel,'Reviewed educational summary');
 const saved=matches(row.id,{active:[],storage,now})[0];
 assert.equal(saved.savedOffline,true);
 assert.equal(saved.savedDate,'2026-12-11');
 assert.equal(saved.reviewLabel,'Reviewed at last sync');
 assert.match(cachedGuide(row.id,{active:[],storage,now}).status,/Saved offline on 2026-12-11/);
 const future=now+24*60*60*1000;
 assert.deepEqual(matches('id:'+row.id,{active:[],storage,now:future}),[]);
 assert.equal(cachedGuide(row.id,{active:[],storage,now:future}),undefined);
});

test('valid empty authoritative refresh removes saved and old supplemental duplicates; shipped app guides are unaffected',()=>{
 const storage=storageMock(), row=active[0];
 syncGuideSearchCache({active:[row],refresh:{authoritative:true,remoteIds:[row.id],checkedAt:now-3000},storage,now});
 assert.equal(matches(row.id,{active:[],storage,now})[0].savedOffline,true);
 const empty={authoritative:true,remoteIds:[],replacedIds:[row.id],checkedAt:now-2000};
 assert.deepEqual(matches('id:'+row.id,{active:[],refresh:empty,storage,now}),[]);
 assert.deepEqual(matches('id:'+row.id,{active:[row],storage,now}),[]);
 assert.equal(cachedGuide(row.id,{active:[],storage,now}),undefined);
 assert.equal(matches('cycle-days',{active:[],storage,now})[0].id,'cycle-days');
 const rerun={authoritative:true,remoteIds:[row.id],checkedAt:now-1000};
 assert.equal(matches(row.id,{active:[row],refresh:rerun,storage,now})[0].savedOffline,false);
});

test('catalog considers only valid complete responses authoritative and sends fixed credentialless requests',async()=>{
 const fallback=globalThis.fetch;
 try{
  for(const [name,remote,authoritative,size] of [
   ['empty',Response.json({version:1,items:[]}),true,0],
   ['success',Response.json({version:1,items:original.items.slice(0,1)}),true,1],
   ['http',new Response(null,{status:503}),false,original.items.length],
   ['invalid-version',Response.json({version:2,items:[]}),false,original.items.length],
   ['invalid-record',Response.json({version:1,items:[{...original.items[0],sourceUrl:'https://evil.invalid/example'}]}),false,original.items.length],
   ['duplicates',Response.json({version:1,items:[original.items[0],original.items[0]]}),false,original.items.length],
  ]){
   const requests=[];
   globalThis.fetch=async(url,opts)=>{
    requests.push(url);
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.body,undefined);
    assert.equal(opts.headers,undefined);
    return url==='./knowledge-catalog.json'?Response.json(original):remote;
   };
   const module=await import('../app/knowledge-library.js?test='+name);
   assert.equal((await module.loadReadings({remote:true})).length,size);
   assert.equal(module.catalogRefresh().authoritative,authoritative);
   if(authoritative)assert.equal(module.catalogRefresh().replacedIds.length,original.items.length);
   assert.deepEqual(requests,['./knowledge-catalog.json','./api/knowledge']);
  }
 }finally{globalThis.fetch=fallback}
});
