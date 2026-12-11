import assert from 'node:assert/strict';
import test from 'node:test';
import {handleInviteMap} from '../server/invite-map.mjs';
const base='https://loom.example/api/invite-map';
const query='?lat=4.17550&lon=73.50930';
const root='https://tiles.openfreemap.org/planet';
const fixtureRevision=root+'/20261122_124456_pt';
const attribution='OpenFreeMap \u2022 OpenMapTiles \u2022 \u00a9 OpenStreetMap contributors';
const env={LOOM_INVITE_MAP_RATE:{limit:async ({key})=>{
 assert.equal(key,'invite-map');return {success:true};
}}};
const metadata=()=>Response.json({maxzoom:14,tiles:[fixtureRevision+'/{z}/{x}/{y}.pbf']});
const pbf=(bytes)=>new Response(bytes,{headers:{'Content-Type':'application/vnd.mapbox-vector-tile'}});
function uint(n){const bytes=[];for(;n>=128;n=Math.floor(n/128))bytes.push((n%128)+128);return Buffer.from([...bytes,n]);}
const join=(...things)=>Buffer.concat(things);
const fUInt=(tag,n)=>join(uint(tag*8),uint(n));
const fBytes=(tag,bytes)=>join(uint(tag*8+2),uint(bytes.length),bytes);
const string=(tag,value)=>fBytes(tag,Buffer.from(value));
const packed=(tag,nums)=>fBytes(tag,join(...nums.map(uint)));
const zig=n=>n<0?-n*2-1:n*2;
function makeFeature(parts,type=2){
 const seq=[];
 let x=0,y=0;
 for(const points of parts){
  const [[sx,sy],...rest]=points;
  seq.push(9,zig(sx-x),zig(sy-y),(rest.length*8)+2);
  x=sx;y=sy;
  for(const [nx,ny] of rest){seq.push(zig(nx-x),zig(ny-y));x=nx;y=ny;}
  if(type===3)seq.push(15);
 }
 return fBytes(2,join(fUInt(1,100),packed(2,[0,0]),fUInt(3,type),packed(4,seq)));
}
function layer(name,cls,...features){
 return fBytes(3,join(string(1,name),...features,string(3,'class'),fBytes(4,string(1,cls)),fUInt(5,4096),fUInt(15,2)));
}
function testTiles(data){
 return async(url)=>url===root?metadata():pbf(data);
}
test('real tile messages clip normalized geometry and omit metadata and hidden layers',async()=>{
 const primary=makeFeature([[[1300,3276],[2007,3276],[2700,3276]]]);
 const small=makeFeature([[[2000,3270],[2090,3300]],[[2150,3200],[2200,3310]]]);
 const park=makeFeature([[[2007,3277],[2100,3280],[2120,3300]]],3);
 const bytes=join(layer('transportation','primary',primary),layer('transportation','minor',small),
  layer('park','park',park),layer('waterway','stream',small),layer('building','hidden-private-data',primary));
 const headers={Origin:'https://loom.example',Cookie:'private-cookie',Authorization:'Bearer private-token','CF-Connecting-IP':'192.0.2.1'};
 const calls=[];
 const response=await handleInviteMap(new Request(base+query,{headers}),env,{fetcher:async(url,options)=>{
  calls.push(url);
  assert.equal(options.method,'GET');
  assert.equal(options.redirect,'error');
  assert.ok(options.signal);
  const h=new Headers(options.headers);
  for(const secret of ['Cookie','Authorization','Origin','CF-Connecting-IP'])assert.equal(h.get(secret),null);
  assert.match(h.get('User-Agent'),/Loom/u);
  return testTiles(bytes)(url);
 }});
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(calls,[root,fixtureRevision+'/14/11537/8001.pbf']);
 const result=await response.json();
 assert.equal(result.attribution,attribution);
 assert.deepEqual(result.lines.map(x=>x.kind),['water','water','park','major','road','road']);
 assert.deepEqual(result.lines.find(x=>x.kind==='major').points,[[0,0.499],[0.5,0.499],[1,0.499]]);
 assert.deepEqual(Object.keys(result.lines[0]),['kind','points']);
 assert.doesNotMatch(JSON.stringify(result),/hidden|private|73\.50/u);
});
test('at most four tiles are fetched, even at extreme map latitudes and the dateline',async()=>{
 const calls=[];
 for(const location of ['?lat=84.9&lon=179.9999999','?lat=0&lon=0','?lat=-85&lon=-180']){
  calls.length=0;
  const r=await handleInviteMap(new Request(base+location),env,{fetcher:async (url)=>{
   calls.push(url);return url===root?metadata():pbf(new Uint8Array());
  }});
  assert.equal(r.status,200);
  assert.ok(calls.length>=2&&calls.length<=5);
  for(const url of calls.slice(1)){
   const [z,x,y]=url.match(/\/(\d+)\/(\d+)\/(\d+)\.pbf$/u).slice(1).map(Number);
   assert.ok(z>=11&&z<=14&&x>=0&&x<2**z&&y>=0&&y<2**z);
  }
  assert.deepEqual(await r.json(),{lines:[],attribution});
 }
});
test('request validation and cross-site blocking happen before the provider or limiter',async()=>{
 const blocked={LOOM_INVITE_MAP_RATE:{limit:async()=>assert.fail('invalid request reached rate limiter')}};
 const options={fetcher:async()=>assert.fail('invalid request reached provider')};
 for(const search of ['', '?lat=4.17&lat=4.2', '?lat=4&lon=3&url=example.test', '?lat=90&lon=30',
   '?lat=4;out%20meta&lon=5','?lat=4e1&lon=3', '?lat=NaN&lon=3',
   '?lat=4&lon=Infinity','?lat=99&lon=0','?lat=-23&lon=-181','?lat=4.12345678&lon=3','?lat=%204&lon=3']){
  const r=await handleInviteMap(new Request(base+search),blocked,options);
  assert.equal(r.status,400,search);
  assert.deepEqual(await r.json(),{error:'invalid_location'},search);
 }
 assert.equal((await handleInviteMap(new Request(base+query,{method:'POST'}),blocked,options)).status,405);
 assert.equal((await handleInviteMap(new Request(base+query,{headers:{Origin:'https://example.test'}}),blocked,options)).status,404);
 assert.equal((await handleInviteMap(new Request(base+query,{headers:{'Sec-Fetch-Site':'cross-site'}}),blocked,options)).status,404);
});
test('fails closed on rate limiting, external URLs in metadata, oversized and invalid protobuf',async()=>{
 const route=new Request(base+query);
 const noProvider={fetcher:async()=>assert.fail('rate-limited request reached provider')};
 const r=await handleInviteMap(route,{LOOM_INVITE_MAP_RATE:{limit:async()=>({success:false})}},noProvider);
 assert.equal(r.status,429);
 assert.equal(r.headers.get('Retry-After'),'60');
 assert.equal((await handleInviteMap(route,{},{})).status,503);
 const unsafeUrl=async(url)=>{
  assert.equal(url,root);
  return Response.json({maxzoom:14,tiles:['https://example.net/{z}/{x}/{y}.pbf']});
 };
 const withHeader=(r)=>async url=>url===root?metadata():r.clone();
 for(const fetcher of [unsafeUrl,async()=>new Response('<html/>'),
  withHeader(new Response('failure',{status:500})),
  withHeader(pbf(new Uint8Array([26,255,255,255]))),
  withHeader(pbf(new Uint8Array(3*1024*1024))),
 ]){
  const bad=await handleInviteMap(route,env,{fetcher});
  assert.equal(bad.status,503);
  assert.deepEqual(await bad.json(),{error:'unavailable'});
 }
});
test('geometry and response stay below the Android limit on dense tiles',async()=>{
 const busy=Array.from({length:310},(_,i)=>makeFeature([Array.from({length:100},(_,j)=>[1800+j*3,3200+(i%30)*2+j%3])]));
 const r=await handleInviteMap(new Request(base+query),env,{fetcher:testTiles(layer('transportation','minor',...busy))});
 const raw=await r.text();
 assert.equal(r.status,200);
 const {lines}=JSON.parse(raw);
 assert.ok(lines.length>1);
 assert.ok(lines.reduce((sum,line)=>sum+line.points.length,0)<=2300);
 assert.ok(Buffer.byteLength(raw)<64*1024);
});

test('an oversize urban tile falls back exactly once at a lower zoom',async()=>{
 const calls=[];
 const r=await handleInviteMap(new Request(base+query),env,{fetcher:async url=>{
  calls.push(url);
  if(url===root)return metadata();
  if(url.includes('/14/'))return new Response('oversize',{headers:{
   'Content-Type':'application/vnd.mapbox-vector-tile','Content-Length':String(2*1024*1024),
  }});
  // Malé's z13 tile local center is about [3060,3686].
  return pbf(layer('transportation','minor',makeFeature([[[3030,3684],[3100,3692]]])));
 }});
 assert.equal(r.status,200);
 assert.equal((await r.json()).lines.length,1);
 assert.deepEqual(calls,[root,fixtureRevision+'/14/11537/8001.pbf',fixtureRevision+'/13/5768/4000.pbf']);
});
