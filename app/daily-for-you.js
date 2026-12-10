// Short local prompts, not predictions or medical guidance.
const variants={
 journal:[
  ['Start with one thing','A mood, a symptom, or a moment worth remembering. One line is enough.'],
  ['A moment for yourself','What took up the most space in your day? Write down whatever comes to mind.'],
  ['Keep what matters','Pick one small detail you’d like to remember tomorrow.']
 ],
 'cycle-days':[
  ['Make the dates yours','An approximate date is easy to forget. If you know when your period started, record that day.'],
  ['Look back at your timeline','Open your calendar to see the dates you recorded. You can correct an entry anytime.'],
  ['Start with what you know','Use the dates you’ve logged as a reference, not a prediction.']
 ],
 flow:[
  ['Notice what’s different','If your flow felt different from usual, jot down a short note about how it affected your day.'],
  ['A simple flow check-in','One detail is enough: how it felt, what changed, or how long it lasted.']
 ],
 cramps:[
  ['Make a note about cramps','If you want to remember the details, note when the cramps started and whether they interrupted anything.'],
  ['Keep the useful details','A quick note on where you felt discomfort and what you were doing can help you look back later.']
 ],
 'pill-record':[
  ['Check your pill record','Use your pack and the dates you logged to look back. You can correct the record if you need to.'],
  ['One small check','If you already know what happened today, record it when you have a moment.']
 ],
 'mood-and-cycle':[
  ['Give today a few words','A brief mood note can help you remember the day without assuming what caused it.'],
  ['Put it in your own words','Choose a word for how you feel, or write a sentence if a label doesn’t quite fit.']
 ],
};
const moodCards={
 Happy:[['Keep a good moment','What made you smile today? A few words are enough to keep it.'],['What worked today?','Write one small thing you’d like more of.']],
 Steady:[['What felt steady?','Note one thing that helped today feel manageable.'],['A detail worth keeping','What would you like to remember about today?']],
 Tender:[['Make some room','How would you describe today to someone who listens well?'],['Keep it gentle','Write what you need right now, even if it’s only a few words.']],
 'Low energy':[['One line is enough','What used up your energy today? You can write a little or leave it for later.'],['Make it easy','If writing feels like too much, try one word for how the day felt.']],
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

