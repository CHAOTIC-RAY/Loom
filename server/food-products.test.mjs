import test from 'node:test';
import assert from 'node:assert/strict';
import {handleFoodProducts,normalizeOffProduct} from './food-products.mjs';

const product={code:'03017620422003',product_name:'Example oats',brands:'Example Farm',product_quantity_unit:'g',quantity:'500g',serving_quantity_unit:'g',
 nutriments:{'energy-kcal_100g':387,'energy-kcal_serving':132,'energy-kcal_prepared_100g':200,proteins_100g:'12.5',carbohydrates_100g:62,fat_100g:7.1,
  fiber_100g:10,sugars_100g:0,salt_100g:'0.03',sodium_100g:0.2,'iron_100g':0.008,unknown:1}};
const baseline={name:'Example oats',brand:'Example Farm',barcode:'03017620422003',basis:'100g',source:'Open Food Facts',kcal:387,protein:12.5,carbs:62,fat:7.1,fibre:10,sugar:0,salt:0.03};
const base='https://loom.example.test/api/food-products';
const env=()=>({LOOM_FOOD_RATE:{limit:async()=>({success:true})}});
const request=(qs,opts)=>new Request(base+qs,opts);

test('normalized as-sold facts preserve explicit zeros and ignore unrelated/per-serving/invalid values',()=>{
 assert.deepEqual(normalizeOffProduct(product),baseline);
 const drink=normalizeOffProduct({...product,product_quantity_unit:'ml',quantity:'1 L',serving_quantity_unit:'ml',nutriments:{'energy-kj_100g':418.4,sugars_100g:140,fat_100g:-1,proteins_100g:'',salt_100g:null}});
 assert.equal(drink.basis,'100ml');assert.equal(drink.kcal,100);
 assert.equal(drink.sugar,null);assert.equal(drink.protein,null);assert.equal(drink.fat,null);assert.equal(drink.salt,null);
 const unknown=normalizeOffProduct({...product,quantity:'',product_quantity_unit:'',serving_quantity_unit:''});
 assert.equal(unknown.basis,null);assert.equal(unknown.kcal,null);
 const conflicting=normalizeOffProduct({...product,serving_quantity_unit:'ml'});
 assert.equal(conflicting.basis,null);assert.equal(conflicting.kcal,null);
 assert.equal(normalizeOffProduct({...product,no_nutrition_data:'on'}).kcal,null);
 assert.equal(normalizeOffProduct({...product,no_nutrition_data:'off'}).kcal,387);
});

test('barcode uses one fixed upstream, identified agent, no request credentials or private metadata',async()=>{
 let calls=0;
 const result=await handleFoodProducts(request('?barcode=3017620422003',{headers:{'Origin':'https://loom.example.test',Cookie:'secret=never',Authorization:'Bearer never','CF-Connecting-IP':'203.0.113.10'}}),env(),{fetcher:async(url,init)=>{
  calls++;
  assert.equal(url.origin,'https://world.openfoodfacts.org');
  assert.equal(url.pathname,'/api/v3/product/3017620422003');
  assert.match(url.searchParams.get('fields'),/nutriments/);
  assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
  assert.deepEqual(Object.keys(init.headers).sort(),['Accept','User-Agent']);
  assert.match(init.headers['User-Agent'],/github\.com\/CHAOTIC-RAY\/Loom/);
  return Response.json({status:'success',product});
 }});
 assert.equal(result.status,200);assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await result.json(),{product:baseline});assert.equal(calls,1);
});

test('search sends only bounded product terms and does not include query in output',async()=>{
 const result=await handleFoodProducts(request('?q='+encodeURIComponent('Crème & Oats')),env(),{fetcher:async(url)=>{
  assert.equal(url.pathname,'/cgi/search.pl');
  assert.equal(url.searchParams.get('search_terms'),'Crème & Oats');
  assert.equal(url.searchParams.get('page_size'),'12');
  assert.equal(url.searchParams.get('json'),'1');
  return Response.json({products:[product,product,{...product,code:'not-a-barcode'},...Array(24).fill(product)]});
 }});
 assert.deepEqual(await result.json(),{products:[baseline]});
});

test('bad input, body, origins and quota do not hit upstream',async()=>{
 let calls=0;
 const opts={fetcher:async()=>{calls++;throw Error('unexpected reverse proxy');}};
 for(const [query,init,status] of [
  ['',{},400],['?barcode=123',{},400],['?barcode=3017620422003&q=extra',{},400],
  ['?q=hi&q=there',{},400],['?q=hello%40example.test',{},400],['?q=foo%0Abar',{},400],
  ['?q='+'a'.repeat(65),{},400],['?q=food',{method:'POST',body:'this is not accepted'},405],
  ['?q=food',{headers:{Origin:'https://other.test'}},404],
  ['?q=food',{headers:{'Sec-Fetch-Site':'cross-site'}},404],
 ])assert.equal((await handleFoodProducts(request(query,init),env(),opts)).status,status);
 const rejected={LOOM_FOOD_RATE:{limit:async({key})=>{assert.equal(key,'open-food-facts-search');return {success:false};}}};
 const quota=await handleFoodProducts(request('?q=food'),rejected,opts);
 assert.equal(quota.status,429);assert.equal(quota.headers.get('Retry-After'),'60');
 assert.equal((await handleFoodProducts(request('?q=food'),{},opts)).status,503);
 assert.equal(calls,0);
});

test('missing products differ from upstream outages, oversized responses or barcode mismatch',async()=>{
 const get=async upstream=>handleFoodProducts(request('?barcode=3017620422003'),env(),{fetcher:async()=>upstream});
 assert.deepEqual(await (await get(new Response('',{status:404}))).json(),{product:null});
 assert.equal((await get(new Response('',{status:429}))).status,429);
 assert.equal((await get(new Response('',{status:503}))).status,503);
 assert.equal((await get(new Response('<p>Not JSON</p>',{headers:{'Content-Type':'text/html'}}))).status,503);
 assert.equal((await get(new Response('x'.repeat(192*1024+1),{headers:{'Content-Type':'application/json'}}))).status,503);
 assert.equal((await get(Response.json({product:{...product,code:'5449000000996'}}))).status,503);
});

