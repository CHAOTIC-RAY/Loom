import {cleanFoodProduct,FOOD_PRODUCT_LIMIT,FOOD_PRODUCT_ROUTE,productBarcode,productQuery} from './loom-food-product.js';

export class FoodLookupError extends Error{
 constructor(code){super(code);this.name='FoodLookupError';this.code=code;}
}
async function request(key,value,{signal}={}){
 const timeout=AbortSignal.timeout(11000);
 try{
  const params=new URLSearchParams({[key]:value});
  const response=await fetch(FOOD_PRODUCT_ROUTE+'?'+params.toString(),{signal:signal?AbortSignal.any([signal,timeout]):timeout,credentials:'omit',redirect:'error',cache:'no-store'});
  if(response.status===429)throw new FoodLookupError('rate_limited');
  if(!response.ok)throw new FoodLookupError('unavailable');
  return await response.json();
 }catch(error){
  if(signal?.aborted)throw new FoodLookupError('cancelled');
  if(error instanceof FoodLookupError)throw error;
  throw new FoodLookupError('unavailable');
 }
}

export async function lookupBarcode(code,options){
 const barcode=productBarcode(code);
 if(!barcode)throw new FoodLookupError('invalid_barcode');
 const data=await request('barcode',barcode,options);
 if(data?.product===null)return null;
 const product=cleanFoodProduct(data?.product);
 if(!product)throw new FoodLookupError('unavailable');
 return product;
}

export async function searchProducts(query,options){
 const q=productQuery(query);
 if(!q)throw new FoodLookupError('invalid_query');
 const data=await request('q',q,options);
 if(!Array.isArray(data?.products))throw new FoodLookupError('unavailable');
 return data.products.slice(0,FOOD_PRODUCT_LIMIT).map(cleanFoodProduct).filter(Boolean);
}
