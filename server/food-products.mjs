import {cleanFoodProduct,FOOD_PRODUCT_LIMIT,FOOD_PRODUCT_ROUTE,productBarcode,productQuery} from '../app/loom-food-product.js';
const OFF_ORIGIN='https://world.openfoodfacts.org';
const UPSTREAM_ID='Loom/0.1 (https://github.com/CHAOTIC-RAY/Loom)';
const FIELDS='code,product_name,product_name_en,generic_name,brands,nutriments,no_nutrition_data,product_quantity_unit,quantity,serving_quantity_unit';
const BODY_LIMIT=192*1024;

function reply(value,status=200,headers={}){
 return Response.json(value,{status,headers:{
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',...headers,
 }});
}

function basisFor(product){
 const normalize=value=>typeof value==='string'?value.trim().toLowerCase():'';
 const packageUnit=normalize(product.product_quantity_unit),servingUnit=normalize(product.serving_quantity_unit);
 const packageText=normalize(product.quantity);
 const countUnits=[...packageText.matchAll(/\d\s*(mg|kg|g|ml|cl|dl|l|fl\.? ?oz|lbs?)\b/gu)].map(m=>m[1]);
 const classify=unit=>/^(?:ml|cl|dl|l|fl\.? ?oz)$/u.test(unit)?'100ml':/^(?:mg|kg|g|lbs?)$/u.test(unit)?'100g':null;
 const units=new Set([packageUnit,servingUnit,...countUnits].map(classify).filter(Boolean));
 // Missing or conflicting units: report an identifiable product but none of its amounts.
 return units.size===1?[...units][0]:null;
}

// The documented OFF *_100g keys are normalized standard units (including 100 mL
// for liquids). Portion numbers and prepared columns must not be mistaken for them.
export function normalizeOffProduct(product){
 if(!product||typeof product!=='object'||Array.isArray(product))return null;
 const n=[true,1,'1','on'].includes(product.no_nutrition_data)?{}:(product.nutriments??{});
 const fromKj=n['energy-kj_100g'];
 const energyKj=typeof fromKj==='number'?fromKj:typeof fromKj==='string'&&/^\d+(?:\.\d+)?$/u.test(fromKj)?Number(fromKj):null;
 return cleanFoodProduct({
  name:[product.product_name,product.product_name_en,product.generic_name].find(x=>typeof x==='string'&&x.trim()),
  brand:product.brands,barcode:product.code,basis:basisFor(product),
  kcal:n['energy-kcal_100g']??(energyKj===null?null:energyKj/4.184),
  protein:n.proteins_100g,carbs:n.carbohydrates_100g,fat:n.fat_100g,
  fibre:n.fiber_100g,sugar:n.sugars_100g,salt:n.salt_100g,
 });
}

async function boundedJson(response){
 if(!response.body||!/^\s*application\/json(?:\s*;|$)/iu.test(response.headers.get('Content-Type')??''))return null;
 const length=response.headers.get('Content-Length');
 if(length!==null&&(!/^\d{1,8}$/u.test(length)||Number(length)>BODY_LIMIT))return null;
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,raw='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>BODY_LIMIT){await reader.cancel();return null;}
   raw+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(raw+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
function offUrl(barcode,query){
 const target=new URL(barcode?'/api/v3/product/'+barcode:'/cgi/search.pl',OFF_ORIGIN);
 target.searchParams.set('fields',FIELDS);
 if(!barcode){
  target.searchParams.set('search_terms',query);
  target.searchParams.set('search_simple','1');
  target.searchParams.set('action','process');
  target.searchParams.set('json','1');
  target.searchParams.set('page','1');
  target.searchParams.set('page_size',String(FOOD_PRODUCT_LIMIT));
 }
 return target;
}
async function allowUpstream(env,kind){
 try{
  const limit=await env.LOOM_FOOD_RATE.limit({key:'open-food-facts-'+kind});
  return limit.success?200:429;
 }catch{return 503;}
}
export async function handleFoodProducts(request,env,{fetcher=fetch}={}){
 const target=new URL(request.url);
 if(target.pathname!==FOOD_PRODUCT_ROUTE)return reply({error:'not_found'},404);
 if(request.method!=='GET')return reply({error:'method_not_allowed'},405,{Allow:'GET'});
 const origin=request.headers.get('Origin');
 if((origin&&origin!==target.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return reply({error:'not_found'},404);
 const params=[...target.searchParams];
 if(target.search.length>600||params.length!==1)return reply({error:'invalid_lookup'},400);
 const [[key,value]]=params;
 const barcode=key==='barcode'?productBarcode(value):null,query=key==='q'?productQuery(value):null;
 if(!barcode&&!query)return reply({error:'invalid_lookup'},400);
 const limited=await allowUpstream(env,barcode?'barcode':'search');
 if(limited===429)return reply({error:'rate_limited'},429,{'Retry-After':'60'});
 if(limited!==200)return reply({error:'unavailable'},503);
 try{
  const upstream=await fetcher(offUrl(barcode,query),{
   method:'GET',headers:{'User-Agent':UPSTREAM_ID,Accept:'application/json'},
   redirect:'error',signal:AbortSignal.timeout(7000),
  });
  if(upstream.status===404&&barcode)return reply({product:null});
  if(upstream.status===429)return reply({error:'rate_limited'},429,{'Retry-After':'60'});
  if(!upstream.ok)return reply({error:'unavailable'},503);
  const data=await boundedJson(upstream);
  if(barcode){
   if(data?.status===0)return reply({product:null});
   const product=normalizeOffProduct(data?.product);
   if(!product||product.barcode.padStart(14,'0')!==barcode.padStart(14,'0'))return reply({error:'unavailable'},503);
   return reply({product});
  }
  if(!Array.isArray(data?.products))return reply({error:'unavailable'},503);
  const seen=new Set(),products=[];
  for(const item of data.products.slice(0,FOOD_PRODUCT_LIMIT)){
   const product=normalizeOffProduct(item);
   if(!product)continue;
   const id=product.barcode.padStart(14,'0');
   if(seen.has(id))continue;
   seen.add(id);products.push(product);
  }
  return reply({products});
 }catch{return reply({error:'unavailable'},503);}
}
