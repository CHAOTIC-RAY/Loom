import {meals,nutritionNumber} from './loom-nutrition-model.js';

const privateWords=/\b(?:allerg(?:y|ic|ies)|anxiety|binge\w*|bleed\w*|calorie\w*|condition|cramp\w*|diabet\w*|digest\w*|disorder|dosage|dose|doctor|email|fatigue|fasting|goal\w*|headache\w*|kcal|limit\w*|log\w*|medicat\w*|meds|medicine|mood\w*|nausea|pain|period\w*|pill\w*|pms|pcos|purge\w*|purging|record\w*|restrict\w*|symptom\w*|tired\w*|weight|workout)\b/iu;
const condition=/\b(?:and then|because|but|don't|do not|if|never|she|he|they|when|whether|while|would|today|tomorrow|yesterday|tonight|last week|next week)\b/iu;
const canReview=/^(?:yes(?:[ ,]+please)?|sure|review(?: food log)?|open nutrition)[.!]?$/iu;

// Only explicit commands with a meal, or a command explicitly saying food,
// may open a proposed food entry. This performs no search and writes nothing.
export function parseNutritionDraft(input){
 let raw=String(input??'').normalize('NFKC').trim();
 if(/^(?:can|could) you\b/iu.test(raw))raw=raw.replace(/\?$/u,'');
 if(!raw||raw.length>150||/[?@;<>\r\n]/u.test(raw)||condition.test(raw))return null;
 const command=/^(?:(?:please|can you|could you)\s+)?(?:log|add|record|save)\s+(?:(food|meal)\s*:\s*)?(.+?)\s*[.!]?$/iu.exec(raw);
 if(!command)return null;
 const forMeal=/^(.*?)[\s,]+(?:for|at)\s+(?:my\s+)?(breakfast|lunch|dinner|(?:a )?snack)$/iu.exec(command[2]);
 const namedMeal=forMeal?.[2].replace(/^a /iu,'');
 const meal=meals.find(item=>item.toLowerCase()===namedMeal?.toLowerCase())||'Snack';
 const what=(forMeal?.[1]??command[2]).trim();
 const numeric=/^(\d{1,5}(?:[.,]\d{1,4})?)\s*(?:kcal|calories?)$/iu.exec(what);
 if(numeric){
  const kcal=nutritionNumber(numeric[1],10000);
  return kcal===null?null:{query:'',meal,kcal};
 }
 if((!forMeal&&!command[1])||privateWords.test(what))return null;
 const amount=/^(\d{1,2}(?:[.,]\d{1,2})?)\s+(?:(?:servings?|portions?)\s+of\s+)?/iu.exec(what);
 const qty=amount?nutritionNumber(amount[1],99):null;
 if(amount&&!(qty>0))return null;
 const query=what.slice(amount?.[0].length??0).replace(/^(?:an?|some|one)\s+/iu,'').trim().replace(/\s+/gu,' ');
 // Alphabetic product text only, without free-form personal explanation.
 if(query.length<2||query.length>56||!/^\p{L}[\p{L}\p{M}\p{N}'’ -]+$/u.test(query)||query.split(' ').length>8)return null;
 return {query,meal,...(qty?{qty}:{})};
}
export const acceptsNutritionDraft=value=>canReview.test(String(value??'').trim());
export const nutritionTrackerUnavailable='The calorie tracker is hidden in Discreet Home and sample mode.';
export const nutritionDraftOffer='Would you like to review this in your food log? Nothing is saved yet.';
