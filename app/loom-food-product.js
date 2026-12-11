// Open Food Facts reports standard inputs per 100 g or 100 mL, as sold.
export const FOOD_PRODUCT_ROUTE='/api/food-products';
export const FOOD_PRODUCT_SOURCE='Open Food Facts';
export const FOOD_PRODUCT_LIMIT=12;
export function productBarcode(value){
 if(typeof value!=='string')return null;
 const code=value.trim();
 return /^(?:\d{8}|\d{12,14})$/u.test(code)?code:null;
}
export function productQuery(value){
 if(typeof value!=='string'||value.length>100||/[\p{C}]/u.test(value))return null;
 const query=value.normalize('NFC').trim().replace(/ +/g,' ');
 return query.length>=2&&query.length<=64&&/[\p{L}\p{N}]/u.test(query)&&/^[\p{L}\p{M}\p{N} .,'’&()+/-]+$/u.test(query)?query:null;
}
const displayText=(value,max)=>typeof value==='string'?value.replace(/[\p{C}]+/gu,' ').replace(/\s+/gu,' ').trim().slice(0,max):'';
export const foodProductNutrients=Object.freeze({kcal:1000,protein:100,carbs:100,fat:100,fibre:100,sugar:100,salt:100});
const amount=(value,max)=>{
 if(typeof value!=='number'&&(typeof value!=='string'||!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu.test(value.trim())))return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&n<=max?Math.round(n*10000)/10000:null;
};
export function cleanFoodProduct(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const name=displayText(value.name,120),barcode=productBarcode(value.barcode);
 if(!name||!barcode)return null;
 const basis=value.basis==='100g'||value.basis==='100ml'?value.basis:null;
 const row={name,brand:displayText(value.brand,75),barcode,basis,source:FOOD_PRODUCT_SOURCE};
 for(const [key,max] of Object.entries(foodProductNutrients))row[key]=basis?amount(value[key],max):null;
 return row;
}
