import {dateKey,validDate,shift} from './model.js';

export const nutritionKey='nutrition-v1';
export const meals=['Breakfast','Lunch','Dinner','Snack'];
export const nutrients=[
 ['kcal','Calories','kcal',10000],['protein','Protein','g',1000],['carbs','Carbohydrates','g',1000],
 ['fat','Fat','g',1000],['fibre','Fibre','g',1000],['sugar','Sugars','g',1000],['salt','Salt','g',100],
 ['satFat','Saturated fat','g',1000],['sodium','Sodium','mg',100000],['cholesterol','Cholesterol','mg',100000],
];
const text=(value,max)=>String(value??'').trim().replace(/\s+/gu,' ').slice(0,max);
export const nutritionVisible=settings=>Boolean(settings&&!settings.demo&&!settings.discreet);
export const emptyNutrition=()=>({enabled:false,entries:[],favorites:[]});
export function nutritionNumber(input,max){
 if(typeof input!=='string'&&typeof input!=='number')return null;
 if(typeof input==='string'&&!/^\d{1,6}(?:[.,]\d{1,4})?$/u.test(input.trim()))return null;
 const n=Number(String(input).replace(',','.'));
 return Number.isFinite(n)&&n>=0&&n<=max?n:null;
}
export function makeFood(input){
 const name=text(input.name,90);
 if(!name)throw Error('Enter a food name.');
 const basis=['100g','100ml','serving'].includes(input.basis)?input.basis:'serving';
 const origin=['Open Food Facts','Nutrition label','Manual'].includes(input.source)?input.source:'Manual';
 const amounts=Object.fromEntries(nutrients.map(([key,label,_unit,max])=>{
  const raw=input[key];if(raw===''||raw==null)return [key,null];
  const number=nutritionNumber(raw,max);
  if(number===null)throw Error('Check the '+label.toLowerCase()+' amount.');
  return [key,number];
 }));
 if(amounts.kcal===null)throw Error('Enter calories in kcal for the selected basis.');
 return {name,brand:text(input.brand,70),barcode:/^\d{8,14}$/u.test(input.barcode??'')?input.barcode:'',basis,source:origin,...amounts};
}
export function makeEntry(input,today=dateKey()){
 if(!validDate(input.day)||input.day>today)throw Error('Choose today or an earlier date.');
 if(!meals.includes(input.meal))throw Error('Choose a meal.');
 const food=makeFood(input),qty=nutritionNumber(input.qty,food.basis==='serving'?250:10000);
 if(!(qty>0))throw Error('Enter an amount greater than zero.');
 return {...food,day:input.day,meal:input.meal,qty};
}
export function entryTotals(entry){
 const factor=entry.basis==='serving'?entry.qty:entry.qty/100;
 return Object.fromEntries(nutrients.map(([key])=>[key,entry[key]==null?null:entry[key]*factor]));
}
export function dayNutrition(entries,day){
 const found=entries.filter(entry=>entry.day===day);
 const values=Object.fromEntries(nutrients.map(([k])=>[k,{sum:0,known:0}]));
 for(const entry of found){const totals=entryTotals(entry);for(const [k] of nutrients)if(totals[k]!=null){values[k].sum+=totals[k];values[k].known++;}}
 return {count:found.length,entries:found,values};
}
export function weekNutrition(entries,end){
 const days=Array.from({length:7},(_,i)=>{const day=shift(end,i-6);return {day,...dayNutrition(entries,day)}});
 const logged=days.filter(d=>d.count);
 return {days,logged:logged.length,average:logged.length?logged.reduce((n,d)=>n+d.values.kcal.sum,0)/logged.length:null};
}
export const foodKey=x=>[x.name,x.brand,x.barcode,x.basis,...nutrients.map(([k])=>x[k]??'')].join('~').toLowerCase();
export function recentFoods(entries){
 const distinct=new Map();
 for(const item of [...entries].reverse()){const k=foodKey(item);if(!distinct.has(k))distinct.set(k,item);if(distinct.size>=10)break;}
 return [...distinct.values()];
}

const labelFields={
 protein:/^\s*proteins?\b/i,carbs:/^\s*(?:total\s+)?carbohydrates?\b/i,fat:/^\s*(?:total\s+)?fat\b/i,
 satFat:/^\s*saturated\s+fat\b/i,fibre:/^\s*(?:(?:dietary|total)\s+)?fi(?:bre|ber)\b/i,sugar:/^\s*(?:total\s+)?sugars?\b/i,salt:/^\s*salt\b/i,
};
// Do not guess which column a value belongs to. Numbers are editable suggestions.
export function parseNutritionLabel(raw){
 const source=String(raw??'').slice(0,6000),lines=source.split(/\r?\n/u);
 const units=new Set([...source.matchAll(/(?:\bper\s+|(?:^|\n)\s*)100\s*(ml|g)\b/giu)].map(m=>m[1].toLowerCase()));
 const serving=/\bper\s+(?:serving|portion)\b/iu.test(source);
 const multipleRows=lines.some(line=>Object.values(labelFields).some(re=>re.test(line))&&[...line.matchAll(/\d+(?:[.,]\d+)?\s*g\b/giu)].length>1);
 const size=/^[\t |:=\[\](){}._/§-]{0,16}serving\s+size[^\n]*?\(\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(g|ml)\s*\)/imu.exec(source);
 const servingSize=size?{qty:nutritionNumber(size[1],1000),unit:size[2].toLowerCase()}:null;
 const ambiguous=multipleRows||units.size>1||(units.size===1&&serving)||/\bper\s+(?:serving|portion)\b[^\n]{0,30}\bper\s+(?:serving|portion)\b/iu.test(source);
 const basis=units.size===1&&!ambiguous?(units.has('ml')?'100ml':'100g'):serving&&!ambiguous?'serving':null;
 if(ambiguous)return {values:{},basis:null,servingSize,needsReview:true,ambiguous:true};
 const values={},contested=new Set();
 const numbers=(line,re)=>[...line.matchAll(re)].map(x=>x[1].replace(',','.'));
 const assign=(key,nums)=>{
  const match=[...new Set(nums)];
  if(!match.length||contested.has(key))return;
  if(match.length>1){contested.add(key);delete values[key];return;}
  const n=nutritionNumber(match[0],nutrients.find(x=>x[0]===key)[3]);if(n===null)return;
  if(Object.hasOwn(values,key)&&values[key]!==n){contested.add(key);delete values[key];return;}
  values[key]=n;
 };
 for(const rawLine of lines){
  // A boxed calorie figure can acquire brackets during OCR. Do not infer unlabeled values or strip arbitrary words.
  const line=rawLine.replace(/^[\s|\[\](){}:;._/§]+/u,'');
  if(/^\s*(?:energy|calories?)\b/iu.test(line)){
   const kcal=numbers(line,/(\d{1,5}(?:[.,]\d{1,3})?)\s*kcal\b/giu);
   const only=/^\s*calories?\s*[: -]+\s*(\d{1,5}(?:[.,]\d{1,3})?)[\s|\[\](){}.,§]*$/iu.exec(line);
   if(kcal.length)assign('kcal',kcal);else if(only)assign('kcal',[only[1]]);
   else {
    const kj=numbers(line,/(\d{1,5}(?:[.,]\d{1,3})?)\s*kj\b/giu);
    if(kj.length===1)assign('kcal',[(Number(kj[0])/4.184).toFixed(1)]);
   }
  }
  for(const [key,re] of Object.entries(labelFields))if(re.test(line)){
   // Less-than values are not exact numbers.
   assign(key,numbers(line.replace(/<\s*\d+(?:[.,]\d+)?\s*g\b/giu,''),/(\d{1,5}(?:[.,]\d{1,3})?)\s*g\b/giu));
  }
  if(/^\s*(?:sodium|cholesterol)\b/iu.test(line)){
   const mg=numbers(line,/(\d{1,5}(?:[.,]\d{1,3})?)\s*mg\b/giu);
   if(mg.length===1&&!line.includes('<'))assign(/^\s*sodium\b/iu.test(line)?'sodium':'cholesterol',mg);
  }
 }
 if(values.sodium!=null&&!Object.hasOwn(values,'salt'))assign('salt',[(values.sodium*0.0025).toFixed(3)]);
 return {values,basis,servingSize,needsReview:true,ambiguous:false};
}

