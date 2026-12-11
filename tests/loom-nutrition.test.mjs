import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEntry,entryTotals,dayNutrition,weekNutrition,recentFoods,parseNutritionLabel,emptyNutrition,nutritionVisible} from '../app/loom-nutrition-model.js';
const today='2026-12-11';
const food={name:'Test oats',meal:'Breakfast',day:today,kcal:'385',protein:'12,5',carbs:'',fat:0,basis:'100g',qty:40};
test('quantity scales known values without turning missing values into zero',()=>{
 const x=makeEntry(food,today);
 assert.deepEqual(entryTotals(x),{kcal:154,protein:5,carbs:null,fat:0,fibre:null,sugar:null,salt:null,satFat:null,sodium:null,cholesterol:null});
 const day=dayNutrition([x,makeEntry({...food,basis:'serving',qty:2,carbs:5,kcal:20},today)],today);
 assert.deepEqual(day.values.carbs,{sum:10,known:1});assert.deepEqual(day.values.fat,{sum:0,known:2});assert.equal(day.values.kcal.sum,194);
 assert.equal(recentFoods([x,x]).length,1);
});
test('rejects bad dates and quantities, and starts off privately',()=>{
 assert.throws(()=>makeEntry({...food,day:'2026-12-12'},today));
 assert.throws(()=>makeEntry({...food,qty:'0'},today));
 assert.throws(()=>makeEntry({...food,kcal:''},today));
 assert.throws(()=>makeEntry({...food,protein:'Infinity'},today));
 assert.equal(nutritionVisible({discreet:true}),false);
 assert.equal(nutritionVisible({demo:true}),false);
 assert.equal(emptyNutrition().enabled,false);
});
test('weekly average excludes days without any logs and does not treat them as zero',()=>{
 const x=makeEntry(food,today);
 const week=weekNutrition([x],today);
 assert.equal(week.days.length,7);assert.equal(week.logged,1);assert.equal(week.average,154);
 assert.equal(weekNutrition([],today).average,null);
});
test('reads US label calories and grams; converts explicit sodium to salt',()=>{
 const r=parseNutritionLabel('Nutrition Facts\nAmount per serving\nCalories 230\nTotal Fat 8g 10%\nTotal Carbohydrate 37g\nDietary Fiber 4 g\nTotal Sugars 6g\nProtein 5g\nSodium 160mg\n');
 assert.equal(r.basis,'serving');
 assert.deepEqual(r.values,{kcal:230,fat:8,carbs:37,fibre:4,sugar:6,protein:5,sodium:160,salt:.4});
});
test('silently selecting a column is never permitted, and unknown bases are not inferred from serving size',()=>{
 assert.deepEqual(parseNutritionLabel('per 100 g | per portion\nEnergy 420 kcal 120 kcal\nFat 15g 4g').values,{});
 assert.equal(parseNutritionLabel('Serving size 100 g\nCalories 190').basis,null);
 assert.deepEqual(parseNutritionLabel('Per 100 mL\nEnergy 418.4 kJ\nProtein <1 g').values,{kcal:100});
 assert.equal(parseNutritionLabel('Per 100 g\nFat 1 g 2 g\nCalories 200').ambiguous,true);
});


test('conflicting full-photo and crop readings are not guessed',()=>{
 const r=parseNutritionLabel('Amount per serving\n| [Calories 100] §\nProtein 5g\nCalories 180\nProtein 5 g');
 assert.equal(r.basis,'serving');
 assert.deepEqual(r.values,{protein:5});
});
