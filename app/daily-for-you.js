// Short local prompts, not predictions or medical guidance.
const variants={
 journal:[
  ['Start with one thing','Write one line about a moment worth keeping.'],
  ['A moment for yourself','What took up the most space in your day?'],
  ['Keep what matters','Pick one small detail you’d like to remember tomorrow.']
 ],
 'cycle-days':[
  ['Make the dates yours','If you remember when your period started, log that date.'],
  ['Look back at your timeline','Look back at your recorded dates in Calendar.'],
  ['Start with what you know','Use the dates you’ve logged as a reference, not a prediction.']
 ],
 flow:[
  ['Notice what’s different','If your flow changed, note how it affected your day.'],
  ['A simple flow check-in','What did you notice about your flow today?']
 ],
 cramps:[
  ['Make a note about cramps','When did cramps start, and did they interrupt your day?'],
  ['Keep the useful details','Jot down where you felt discomfort and what you were doing.']
 ],
 'pill-record':[
  ['Check your pill record','Compare your pack with the doses you recorded.'],
  ['One small check','If you know whether you took your pill today, log it.']
 ],
 'mood-and-cycle':[
  ['Give today a few words','Note how you felt today, without needing a reason.'],
  ['Put it in your own words','What’s one word for how you feel?']
 ],
};
const moodCards={
 Happy:[['Keep a good moment','What made you smile today?'],['What worked today?','Write one small thing you’d like more of.']],
 Steady:[['What felt steady?','Note one thing that helped today feel manageable.'],['A detail worth keeping','What would you like to remember about today?']],
 Tender:[['Make some room','How would you describe today to someone who listens well?'],['Keep it gentle','Write what you need right now, even if it’s only a few words.']],
 'Low energy':[['One line is enough','What used up your energy today?'],['Make it easy','If writing feels like too much, try one word for how the day felt.']],
};
export function dayNumber(day){return Math.floor(Date.parse(day+'T00:00:00Z')/86400000)||0}
export function dailyCardCopy(guide,mood,day){
 const n=dayNumber(day),local=moodCards[mood];
 const pick=(local&&n%2===0?local:null)||variants[guide.id];
 if(!pick)return [guide.title,guide.short||'Open this guide when you have a quiet moment.'];
 // Alternate mood and guide contexts, but rotate each set independently.
 return pick[Math.abs(local?Math.floor(n/2):n)%pick.length];
}
export function isAiReflectionDay(day){return dayNumber(day)%5===1}
export function aiReflectionQuestion(reply){
 if(typeof reply!=='string'||reply.length>300)return null;
 const hit=reply.trim().match(/(?:^|[.!]\s+)((?:What|How|Which|Would|Is there|Could)\s+[\p{L}\p{M} ,’'-]{8,111}\?)$/u);
 return hit&&!/\b(?:diagnos\w*|treat\w*|cure|prescrib\w*|dose|dosage|medical|doctor|therapy|medicat\w*|pregnan\w*|bleeding|symptom\w*)\b/i.test(hit[1])?hit[1]:null;
}

