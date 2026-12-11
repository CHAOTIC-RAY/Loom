import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupBarcode,searchProducts} from '../app/loom-food-lookup.js';

test('public DB client sends only submitted input to Loom and retains manual fallback distinctions',async()=>{
 const actualFetch=globalThis.fetch,requests=[];
 globalThis.fetch=async(url,init)=>{
  requests.push([url,init]);const query=new URL('https://loom.example.test'+url).searchParams;
  if(query.get('barcode')==='3017620422003')return Response.json({product:null});
  if(query.get('q')==='Example & oats')return Response.json({products:[]});
  return Response.json({}, {status:429});
 };
 try{
  assert.equal(await lookupBarcode(' 3017620422003 '),null);
  assert.deepEqual(await searchProducts('Example & oats'),[]);
  assert.equal(requests[0][0],'/api/food-products?barcode=3017620422003');
  assert.equal(requests[1][0],'/api/food-products?q=Example+%26+oats');
  assert.equal(requests[1][1].credentials,'omit');assert.equal(requests[1][1].redirect,'error');assert.equal(requests[1][1].body,undefined);
  await assert.rejects(()=>searchProducts('invalid@example.test'),{code:'invalid_query'});
  await assert.rejects(()=>lookupBarcode('one'),{code:'invalid_barcode'});
  assert.equal(requests.length,2);
  await assert.rejects(()=>searchProducts('apples'),{code:'rate_limited'});
 }finally{globalThis.fetch=actualFetch;}
});
