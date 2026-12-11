const choices = pairs => Object.freeze(Object.fromEntries(pairs));
const question = (id, prompt, options) => Object.freeze({id, prompt, options: choices(options)});

export const couplesQuestions = Object.freeze([
 question('wind-down','What sounds good after a long day?',[
  ['talk','Talk for a few minutes'],['quiet','Sit together quietly'],['space','Take some time alone']]),
 question('show-up','What’s a small thing that helps you feel cared for?',[
  ['ask','Ask how I’m doing'],['help','Offer to handle one task'],['time','Make a little time for us']]),
 question('make-plans','How do you like to make plans together?',[
  ['early','Pick a date early'],['together','Decide together on the day'],['surprise','Trade turns choosing a surprise']]),
 question('date-idea','What would you pick for our next date?',[
  ['outside','A walk or time outdoors'],['food','Something good to eat'],['cozy','A cozy night in']])
]);

export function cleanQuizAnswers(input) {
 const output={};
 if(!input||typeof input!=='object'||Array.isArray(input))return output;
 for(const q of couplesQuestions){
  if(Object.hasOwn(input,q.id)&&typeof input[q.id]==='string'&&Object.hasOwn(q.options,input[q.id]))output[q.id]=input[q.id];
 }
 return output;
}

export function quizStorageKey({role,scope}={}){
 if(!['owner','partner'].includes(role)||typeof scope!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(scope))return null;
 return `loom:couples-quiz:v1:${role}:${scope}`;
}

export function readQuizDraft(storage, identity) {
 const key=quizStorageKey(identity);
 if(!key)return {};
 try{
  const value=JSON.parse(storage?.getItem(key));
  return value?.v===1?cleanQuizAnswers(value.answers):{};
 }catch{return {};}
}

export function writeQuizDraft(storage,identity,input){
 const key=quizStorageKey(identity);
 if(!key||!storage)return false;
 try{
  const answers=cleanQuizAnswers(input);
  if(!Object.keys(answers).length)storage.removeItem(key);
  else storage.setItem(key,JSON.stringify({v:1,answers}));
  return true;
 }catch{return false;}
}

export function selectedQuizAnswers(input,selected){
 if(!Array.isArray(selected))return {};
 const answers=cleanQuizAnswers(input), allow=new Set(selected), result={};
 for(const q of couplesQuestions){
  if(allow.has(q.id)&&Object.hasOwn(answers,q.id))result[q.id]=answers[q.id];
 }
 return result;
}

export function previewQuizShare(input,selected){
 const answers=selectedQuizAnswers(input,selected);
 const lines=couplesQuestions.filter(q=>Object.hasOwn(answers,q.id)).map(q=>`${q.prompt}\n${q.options[answers[q.id]]}`);
 return lines.length?`Our little quiz · Loom\n\n${lines.join('\n\n')}`:'';
}
