import {answerLocalQuestion} from './loom-local-answers.js';
import {shift} from './model.js';
import {isPrivateGuideQuery,searchLoomGuides} from './loom-guide-search.js';

const topics=[
 ['period dates',/\b(?:periods?|prd|cycle dates?|bleeding)\b/u],
 ['pill',/\b(?:pills?|pil|dose|tablet)\b/u],
 ['mood',/\b(?:moods?|mod|how (?:did|was) i (?:feel|feeling)|how i felt)\b/u],
 ['energy',/\b(?:energy|enrgy)\b/u],
 ['symptoms',/\b(?:symptoms?|symtoms?|cramps?|headaches?|nausea|bloating)\b/u],
 ['flow',/\bflow\b/u],
 ['journal note',/\b(?:journal|diary|notes?|write|wrote)\b/u],
 ['sexual desire',/\b(?:libido|sex drive|sexual desire)\b/u],
 ['preferences',/\b(?:preferences?|setup answers?|tracking settings?)\b/u],
 ['memory',/\b(?:saved memory|remember about me|know about me|my (?:saved )?name)\b/u],
];
const relativeDay='today|yesterday|(?:this|last) week|(?:last|past) \\d{1,2} days?|\\d{1,2} days? ago|\\d{4}-\\d{2}-\\d{2}';
const follow=new RegExp('^(?:and |what (?:about|abt) |how about )('+relativeDay+')[?.!]*$','u');
const terseLookup=new RegExp('^(?:my )?(?:mood|energy|pill(?: status)?|symptoms?|flow|journal|logs?|records?) (?:for )?(?:'+relativeDay+')[?.!]*$','u');
const privateOther=/\b(?:my partner(?:'s)?|my wife(?:'s)?|my husband(?:'s)?|my friend(?:'s)?|someone else|their|his|her|she|he)\b/u;
const writeCommand=/^(?:(?:please\s+|(?:can|could|would) (?:you|u)\s+|i want (?:you )?to\s+)*)(?:log|record|save|add|edit|delete|remove|change|cancel)\b/u;
const readVerb=/\b(?:look up|pull up|show|check|see|find|tell me|read|did i|what (?:did|was|were|have|do)|how (?:was|much|many|did)|when (?:did|was)|was my|were my|have i|is my .{1,26}(?:saved|logged|recorded))\b/u;
const recordWords=/\b(?:saved|recorded|logged|logs?|records?|tracked|entries|history|wrote|remember|know about me)\b/u;
const advice=/\b(?:should|diagnos\w*|predict\w*|is it normal|normal for|side effects?|how (?:do|should) i (?:take|use)|(?:do|could|can) i be pregnant|why (?:am|is|was|did))\b/u;
const future=/\b(?:when (?:is|will) my next|tomorrow|next (?:week|month|period|cycle))\b/u;
const normalize=value=>String(value??'').normalize('NFKC').replace(/[‘’]/gu,"'").toLowerCase().replace(/\s+/gu,' ').trim().slice(0,350);
function withDate(text,now){
 return text.replace(/\b(\d{1,2}) days? ago\b/u,(raw,count)=>Number(count)>0&&Number(count)<=90?shift(now,-Number(count)):raw);
}

export function checkinUnderstanding(value,{data,now,lastTopic=''}={}){
 const q=normalize(value);
 if(!q||writeCommand.test(q))return null;
 const continuation=follow.exec(q);
 if(continuation&&lastTopic){
  const lookup='Show my '+lastTopic+' '+withDate(continuation[1],now);
  const answer=answerLocalQuestion(lookup,data,{now});
  return {kind:'records',answer,context:answer.locked?'':lastTopic};
 }
 const named=topics.filter(([,re])=>re.test(q)).map(([key])=>key);
 // A question about someone else's history must never return this user's history.
 if(privateOther.test(q)&&recordWords.test(q)&&readVerb.test(q))return {kind:'notice',message:"I won't use your records to answer a question about someone else."};
 const selfRecord=/\b(?:my|did i|have i|i (?:logg?ed|recorded|wrote|took|skipped))\b/u.test(q);
 if(!privateOther.test(q)&&!advice.test(q)&&!future.test(q)&&(terseLookup.test(q)||readVerb.test(q)
   &&((selfRecord&&named.length)||(recordWords.test(q)&&(named.length||selfRecord))))){
  const lookup=withDate(/^(?:when did my period start|when was my period)[?.!]*$/u.test(q)?'When was my last period?':q,now).replace(/\b(?:prd|pil|mod|enrgy|symtoms?)\b/gu,word=>({prd:'period',pil:'pill',mod:'mood',enrgy:'energy'}[word]||'symptoms'));
  const answer=answerLocalQuestion(lookup,data,{now});
  return {kind:'records',answer,context:!answer.locked&&named.length===1&&!['preferences','memory'].includes(named[0])?named[0]:''};
 }
 const explicitGuide=/^(?:please\s+)?(?:(?:can|could|would) (?:you|u)\s+)?(?:find|show|open|recommend|give)(?: me)? (?:a |the |some )?guides?\s*(?:on |about |for )?(.+)$/u.exec(q);
 const explainer=/^(?:what (?:is|are)|explain|tell me about)\s+(.+?)[?.!]*$/u.exec(q);
 const topic=(explicitGuide?.[1]??explainer?.[1]??'').trim();
 // Search the bundled/cached sources only. Personal or high-risk input stays
 // with the existing clinical/privacy handling, not in a guide query.
 if(topic&&!privateOther.test(q)&&!isPrivateGuideQuery(q)&&!advice.test(q)
   &&(explicitGuide||named.length||/\b(?:pcos|pms|puberty|hormones?|contraception|ovulation|intimacy)\b/u.test(q))){
  const guides=searchLoomGuides(topic).filter(row=>row.type==='guide').slice(0,2);
  if(guides.length)return {kind:'guides',guides};
  if(explicitGuide)return {kind:'notice',message:"I couldn't find a matching guide in Loom. Which topic should I narrow it to?"};
 }
 return null;
}
