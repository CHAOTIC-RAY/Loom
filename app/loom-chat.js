import {parsePartnerDateRequest} from './loom-partner-dates-model.js'; import {dateKey as partnerDateKey} from './model.js';
import {backArrow} from './floral-icons.js';
import {acceptsNutritionDraft,nutritionDraftOffer,nutritionTrackerUnavailable,parseNutritionDraft} from './loom-nutrition-intent.js';
import {animate} from './motion.js';
import {createLoomLoader} from './loom-loader.js';
import {chatMascot} from './loom-chat-mascot.js';
import {casualTopic,topicFollowupsEnabled,topicFollowupsSupported,topicFollowup,followupDisclosure,followupsCoolingDown} from './loom-casual-client.js';

const prompts=[
 {label:"Name what you're feeling", lines:[
  ['gentle',"What feeling is most present right now? There's no need to explain or solve it."],
  ['gentle',"If the feeling is hard to name, close enough is fine. What word comes to mind first?"],
  ['gentle',"Two feelings can show up at once. Is there one you could give a little room to right now?"],
  ['practical',"Try finishing one short sentence: “Right now I feel ___.” You can leave it at that."],
  ['practical',"What were you doing just before the feeling shifted? One small detail is enough."],
  ['practical',"If you had to describe today in three words, which one would you keep?"],
 ]},
 {label:'Find one small next step',lines:[
  ['gentle',"What would make the next hour a little easier? It could be a pause, a quieter place, or asking someone you trust to check in."],
  ['gentle',"Is there anything you can leave for later, without having to decide about it right now?"],
  ['gentle',"If today has already asked a lot of you, what would be enough for the rest of it?"],
  ['practical',"Pick one thing that fits into five minutes. What could you do first, without needing to finish the rest?"],
  ['practical',"What do you need next: a little space, something to eat, or a hand with one task? Pick just one."],
  ['practical',"What's one thing in your way right now? Could you move it, ask someone for help, or set it aside for today?"],
 ]},
 {label:'Think about support',lines:[
  ['gentle',"Is there someone you'd feel comfortable talking to? You don't have to tell them everything."],
  ['gentle',"Think of someone who lets you take your time. Would a quiet check-in with them feel easier than explaining it all?"],
  ['gentle',"If talking feels like too much, would it help to ask someone just to sit with you for a bit?"],
  ['practical',"If you want a starting line, try: “Do you have a few minutes? I'd like someone to listen.”"],
  ['practical',"Would a text, a call, or a short walk be easiest? Pick the one that takes the least effort today."],
  ['practical',"What would actually help: being heard, getting help with one task, or making plans to check in later? You can ask for just that."],
 ]},
];
const toneActions=[
 {key:'gentle',label:'A gentler prompt',aliases:['gentle','gentler','a gentler prompt','gentler prompt','something gentler','make it gentler','can i get a gentler prompt','give me a gentler prompt']},
 {key:'practical',label:'Something more practical',aliases:['practical','more practical','something practical','something more practical','a practical prompt','a more practical prompt','make it practical','can i get a more practical prompt']},
 {key:'another',label:'Try another prompt',aliases:['another','another prompt','try another','try another prompt','different prompt','show me another prompt','give me another prompt']},
];
const typedChoices=[
 ['feelings','name what i am feeling','name what im feeling','name what youre feeling','how i feel','how im feeling','name it'],
 ['next step','a small next step','one small next step','find one small next step','one thing i can do'],
 ['support','think about support','who can i talk to','someone to talk to','ask for support'],
];

const acknowledgments=Object.freeze({
 pressure:["That sounds like a lot to hold at once.","We don't have to untangle the whole thing right now.","Let's make the next bit smaller."],
 focus:["It's hard to find a starting point when everything's competing for your attention.","You don't need to solve the whole thing before you take one step.","We can start with what’s in front of you, not the whole list."],
 next:["Let's keep the next step small enough to actually try.","You don't have to have the whole plan yet.","One doable thing is enough for now."],
 worry:["That sounds unsettling. We can take a moment before trying to solve it.","It’s okay if the worry doesn’t have a neat explanation.","We can slow down and start with what feels clearest."],
 low:["I'm sorry it's been heavy.","You don't have to put a good spin on it here.","No need to make it sound better than it feels."],
 frustrated:["That sounds frustrating. We can give it a bit of room.","You don't have to explain it perfectly.","Let's pause before deciding what to do with that feeling."],
 positive:["That's a moment worth noticing.","We can make a little room for what's going well, too.","If you want, we can linger on the good bit for a minute."],
 support:["You don't have to find the perfect words to reach out.","It's okay to ask someone to listen before you know what you need.","We can think about one person or one small way to ask."],
 alone:["That can feel lonely. You can start with a small connection.","You don't have to share everything to ask for company.","Maybe we can think of someone you'd feel okay reaching out to."],
 feelings:["You don't have to name it perfectly.","We can stay with that for a moment without rushing to fix it.","A rough description is enough to get started."],
});

// These are local cue categories, not an AI model, diagnosis or crisis
// assessment. Only the selected category reaches the reflection transcript.
export function reflectionIntent(value){
 const text=String(value??'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200f\u2060'’]/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const has=pattern=>pattern.test(text);
 if(!text)return null;
 if(has(/\b(?:suicid\w*|self harm|self injur\w*|overdos\w*|(?:kill|killing|hurt|hurting|harm|harming|cut|cutting) myself|(?:kill|hurt|harm) (?:someone|another person)|(?:end|ending|take|taking) my (?:own )?life|(?:want|wish|going|plan|hope) to die|want to be dead|(?:wish i (?:was|were)|better off) dead|(?:dont|do not) want to (?:live|be alive|wake up)|not worth living|dont want to be here anymore|(?:cant|cannot) (?:go on living|keep myself safe|stop myself from|trust myself to be alone)|im not safe|not safe at home|(?:scared|afraid) (?:ill|i will|i might) (?:hurt|harm|kill)|(?:cant|cannot) breathe|chest pain|bleeding heavily|passed out|lost consciousness|in immediate danger|(?:threatened|threatening) to (?:kill|hurt) me)\b/u))
  return 'urgent';

 const change=toneActions.find(({aliases})=>aliases.includes(text));
 if(change)return change.key;
 if(has(/\b(?:make|keep|try|can you|could you|give me|need|prefer|want|something|be a bit)\b.*\b(?:gentler|more gentle|softer|more reassuring|a softer prompt)\b/u))return 'gentle';
 if(has(/\b(?:make|keep|try|can you|could you|give me|need|prefer|want|something)\b.*\b(?:more practical|more concrete|more actionable|less abstract)\b/u))return 'practical';
 if(has(/^(?:(?:no|maybe|yes|please|could you|can you|id like|i would like|i want|lets)\s+)*(?:(?:try|give me|show me|hear|have)\s+)?(?:one more|another(?: (?:reflection|prompt|question|one))?|(?:a )?different (?:reflection|prompt|question|one)|something different)(?: please)?$/u))
  return 'another';

 if(has(/^(?:(?:please|can you|could you|i want to|id like to|i would like to|i need to|let me|lets|i think ill|maybe ill|i want|id like)\s+)*(?:open (?:my|the) journal|open journal|journal|go to (?:my|the) journal|start (?:a|my) journal(?: entry)?|write(?:(?: this| it| my thoughts) down| a journal entry)?(?: privately)?(?: (?:in|into) (?:my |the )?journal)?)(?: please| today| now)?$/u))
  return 'journal';
 if(has(/\b(?:diagnos\w* me|what do i have|do i have (?:adhd|depression|anxiety|ocd|ptsd|bipolar\w*|a disorder)|am i (?:clinically depressed|bipolar)|which (?:medication|medicine|pill)|what (?:medication|medicine|dose|drug)|(?:should|can) i (?:stop|start|switch|take|change) (?:taking |my )?(?:medication|medicine|antidepressants?|a dose|a sedative))\b/u))
  return 'clinical';
 const index=typedChoices.findIndex(phrases=>phrases.includes(text));
 if(index>=0)return index;
 if(has(/^(?:(?:ok|okay|yeah|yes|sure)(?: please| that would help| i guess| i think so)?|that would help|lets try that|go on|keep going)$/u))return 'another';
 if(has(/^(?:thanks|thank you|thank you loom|thats helpful|that helped|im good for now|thats enough(?: for now)?|i think thats enough|got it)$/u))return 'enough';

 if(/^(?:i )?(?:need|want(?: use)?|could (?:use|do with)) (?:some |a little |your )?help(?: please)?$/u.test(text))return {focus:2,cue:'support'};
 const relationship=/(?:\b(?:troubl\w*|torubl\w*|argu\w*|fight\w*|conflict\w*|tension|drift\w*|difficult\w*|problem\w*|struggl\w*)\b.{0,55}\b(?:wife|husband|spouse|partner|girlfriend|boyfriend|marriage|relationship)\b|\b(?:wife|husband|spouse|partner|girlfriend|boyfriend|marriage|relationship)\b.{0,55}\b(?:troubl\w*|torubl\w*|argu\w*|fight\w*|conflict\w*|tension|drift\w*|difficult\w*|problem\w*|struggl\w*)\b)/u;
 if(has(relationship))return {focus:0,cue:'relationship'};
 if(has(/\b(?:someone to talk to|someone to listen|someone who will listen|who (?:can|should) i talk to|no one to talk to|nobody (?:to talk to|to turn to|understands|gets it)|reach out|ask (?:someone|a friend|for help)|find someone to talk to|tell (?:a friend|my friend|my partner|my family)|(?:talk|chat|text) (?:with|to) (?:someone|a friend|my friend|my partner|my family)|need (?:some )?support|looking for support|need company)\b/u))
  return {focus:2,cue:'support'};
 if(has(/\b(?:lonely|isolated|feel(?:ing)? (?:(?:so|really|very|completely|quite) )?alone|all on my own|no one around|miss having someone|nobody cares)\b/u))
  return {focus:2,cue:'alone'};
 if(has(/\b(?:focus|concentrat\w*|distract\w*|putting it off|procrastinat\w*|cant (?:get anything done|think straight|make up my mind|work out where to start)|cannot (?:get anything done|think straight)|dont know where to (?:start|begin)|mind keeps wandering|keep getting sidetracked|all over the place)\b/u))
  return {focus:1,cue:'focus'};
 if(has(/\b(?:overwhelm\w*|piling up|too much (?:to do|going on|at once|on my plate)|drowning in (?:work|things|my thoughts)|juggling too much|cant keep up|cannot keep up|swamped|under a lot of pressure|everythings too much|everything feels like too much)\b/u))
  return {focus:1,cue:'pressure'};
 if(has(/\b(?:what (?:can|could|should|do) i do(?: now| next| first)?|where (?:do|should|can) i start|something i can do|next (?:small )?step|make a plan|first move|need to get started|help me get started|feeling stuck|i feel stuck|im stuck)\b/u))
  return {focus:1,cue:'next'};
 if(has(/\b(?:stress(?:ed|ing(?: out)?|ful)?|anxious|anxiety|worri\w*|on edge|panick\w*|panic|scared|afraid|nervous|tense|uneasy)\b/u))return {focus:0,cue:'worry'};
 if(has(/\b(?:not feel(?:ing)? (?:very )?(?:well|good|okay|ok|great)|feel(?:ing)? (?:unwell|sick))\b/u))return {focus:0,cue:'unwell'};
 if(has(/^(?:well |honestly )?(?:(?:im |i am |ive been )?(?:not (?:so|too|that|very|really) (?:good|great|okay|ok|well)|not my best|could be better|been better|hanging in there|not doing (?:so |that |too )?(?:good|great|well)|a bit rough|pretty rough)(?: today| lately)?|(?:im |i am )?not doing so hot)$/u))
  return {focus:0,cue:'low'};
 if(has(/\b(?:sad|down (?:today|lately|at the moment)|feeling down|feel down|(?:feel(?:ing)?|geeling|feling|feelin) (?:really |pretty |a bit |a little )?lo+w\b|really down|upset|heartbroken|low mood|grief|grieving|depressed|empty inside|numb|rough day|hard time|hard day)\b/u))return {focus:0,cue:'low'};
 if(has(/\b(?:angry|anger|frustrat\w*|irritat\w*|annoyed|embarrass\w*|ashamed|guilty|resent\w*|fed up)\b/u))return {focus:0,cue:'frustrated'};
 if(has(/\b(?:happy|grateful|relieved|great day|good day|feel(?:ing)? good|feel(?:ing)? calm|im proud|feel(?:ing)? proud|excited|good news)\b/u))return {focus:0,cue:'positive'};
 if(has(/\b(?:feel(?:ing|ings)?|emotions?|mixed up|needed to vent|want to vent|let it out|reflect on|wanna talk about (?:something|it)|not sure what i feel)\b/u))return {focus:0,cue:'feelings'};
 return null;
}
const followups=Object.freeze({
 unwell:["I'm sorry you're not feeling well. Is it more physical, emotional, or a bit of both?","I'm listening. You can tell me what feels off, even if it's hard to describe."],
 relationship:["I’m sorry things feel difficult between you right now. Would you rather talk about what happened or how it’s been affecting you?","That sounds hard to sit with. What do you wish they understood about how you’re feeling?"],
 low:["I’m sorry you’re feeling low today. Has something been weighing on you, or has it been a low day without a clear reason?","What would feel better right now: talking it through or taking a small break?"],
 worry:["That sounds unsettling. What’s the part you keep coming back to?","Would it help to name what’s in your control right now?"],
 pressure:["That sounds like a lot at once. What’s taking up the most space right now?","What is one thing that can wait?"],
 focus:["Where are you getting stuck: starting, deciding what matters, or staying with it?","What’s the smallest part you could start with?"],
 next:["What would make the next few minutes a little easier?","Would it help to choose one small thing to try?"],
 alone:["That can feel lonely. Would you rather talk about it or think of someone you could reach out to?","Is there someone you’d feel comfortable hearing from, even briefly?"],
 support:["Would you like someone to listen, help with something practical, or keep you company?","What would make it easier to reach out?"],
 frustrated:["That sounds frustrating. What part got to you most?","Would you rather talk about what happened or what you want to do next?"],
 positive:["I’m glad there’s something good to notice. What’s been making the difference?","What part of that would you like to remember?"],
 feelings:["What feels strongest about it right now?","Would you rather stay with that feeling or think about what would help?"]
});
export const urgentReflectionReply='If you may be in immediate danger, contact your local emergency service or seek urgent in-person help now. Do not wait for Loom.';
export const clinicalReflectionReply='I can help you find general, source-linked information. I can’t diagnose or recommend treatment for your situation. A qualified clinician or pharmacist can help with personal questions.';
// Recognize literal small talk, including common texting abbreviations. The
// local reply answers it directly; AI gets only the existing preset topic ID.
const toSmallTalkText=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/['’]/gu,'')
 .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const asksAboutLoom=value=>/(?:^|\s)(?:how (?:are|r) (?:you|u)(?: doing| feeling| today)?|how (?:do|d) (?:you|u) feel(?: today)?|how (?:you|u) feel(?:ing)?|how(?:s| is) it going|how(?:s| is) your day)(?: (?:loom|today|right now))?$/u.test(toSmallTalkText(value));
const smallTalkAck=cue=>{
 if(cue==='positive')return "I'm glad you're feeling good. Thanks for asking about me, too.";
 if(cue==='low'||cue==='worry'||cue==='pressure')return "Thanks for asking about me. It sounds like you've got a lot on your mind.";
 return "Thanks for asking. I don't have feelings of my own, but I'm here to chat.";
};
export function usableAiQuestion(result,recent=[]){
 const reply=result?.reply;
 return typeof reply==='string'&&/^[^.!?]+\?$/u.test(reply.trim())&&
  !/\b(?:fictional|scene|fictional character)\b/iu.test(reply)&&
  !recent.some(previous=>typeof previous==='string'&&previous.trim().toLowerCase()===reply.trim().toLowerCase());
}
export function automaticQuestionTopic(picked,turn,original=''){
 // Even when a health concern is phrased like an everyday feeling, do not use
 // cloud follow-ups for it. The server independently accepts preset IDs only.
 if(/\b(?:medicat\w*|medical|diagnos\w*|my (?:health|period|cycle)|ovulat\w*|menstrua\w*|pcos|pmos|pms|pmdd|pregnan\w*|miscarri\w*|contracep\w*|birth control|pill\w*|symptom\w*|cramp\w*|pelvic|bleed\w*|fever\w*|illness\w*|disease\w*|injur\w*|infection\w*|sick\w*|depress\w*|panic attack\w*|panic disorder\w*|anxiety disorder\w*|suicid\w*|self[ -]?harm|abus\w*|assault\w*|trauma\w*|sex\w*)\b/iu.test(String(original).normalize('NFKC')))return null;
 // A direct question about Loom needs a direct answer, not an unrelated
 // reflection question. An unclear or carry-over cue likewise isn't a
 // reliable topic to send. Health/safety checks above still take priority.
 if(turn?.social||turn?.smallTalk||turn?.clarification||turn?.action||turn?.cue==='unwell')return null;
 if(picked===null){
  const text=toSmallTalkText(original);
  return /^(?:meh|ugh|a bit of a mixed day|its been a mixed day|a mixed day)$/u.test(text)?'feelings':null;
 }
 if(typeof picked!=='object'||turn?.cue!==picked.cue||picked.cue==='unwell')return null;
 const topic=casualTopic({cue:picked.cue==='relationship'?'support':picked.cue});
 return topic==='general'?null:topic;
}
// A low-confidence match only frames a question. Use fixed labels, never
// republish raw input or treat a phrase as a fact, log command or AI topic.
const clarificationClues=[
 ['pill','the pill break',/\b(?:pill (?:break|brk|free break)|break (?:between|from) (?:my |the )?pill packs?|placebo week)\b/u,
  'Are you asking about the timing of your pill break or when to start the next pack?'],
 ['pill','the pill pack',/\b(?:pill (?:packs?|pck)|birth control pills?|contraceptive pills?)\b/u,
  'Which part of the pill pack are you asking about: the schedule or something else?'],
 ['cycle','your cycle',/\b(?:periods?|cycle dates?|menstrual cycle|late cycle|ovulation|spotting)\b/u,
  'Is this about when something happened in your cycle, or what you noticed?'],
 ['symptoms','the symptoms',/\b(?:cramps?|headaches?|nausea|bloating|symptoms?)\b/u,
  'Are you asking about a symptom you noticed, or trying to find a guide about it?'],
 ['sleep','sleep',/\b(?:sleep|slept|insomnia|bedtime|waking up|cant get to sleep)\b/u,
  'Is this about getting to sleep, waking up, or how rested you feel?'],
 ['partner','your partner',/\b(?:partner|wife|husband|spouse|boyfriend|girlfriend|marriage|relationship)\b/u,
  'Is this about something that happened with your partner, or what to say next?'],
 ['work','the work shift',/\b(?:(?:night|day|work|late|early) sh(?:ift|fit)|work schedule)\b/u,
  'Was it something during the work shift, or how things felt afterward?'],
 ['work','work',/\b(?:work|deadline|meetings?|coworker|colleague|boss)\b/u,
  'Is this about what happened at work, or what comes next?'],
 ['food','food',/\b(?:meal|calories|food log|nutrition label|breakfast|lunch|dinner)\b/u,
  'Is this about what you ate, or how to add it to your food log?'],
 ['journal','the journal',/\b(?:journal|journaling|journal entry|private note)\b/u,
  'Is this about something you wrote, or how to start a journal entry?'],
];
function phraseClarification(value,recent){
 const text=toSmallTalkText(String(value??'').slice(0,1200).replace(/https?:\/\/\S+|\S+@\S+/giu,' ')),hits=new Map();
 for(const [group,label,pattern,question] of clarificationClues){
  const index=text.search(pattern);
  if(index>=0&&!hits.has(group))hits.set(group,{index,label,question});
 }
 const [first,second]=[...hits.values()].sort((a,b)=>a.index-b.index);
 if(!first)return null;
 const replies=second
  ?['Would you like to start with '+first.label+' or '+second.label+'?',first.question]
  :[first.question,'What would you like me to understand about '+first.label+'?'];
 return replies.find(reply=>!recent.includes(reply))??null;
}
export function localReflectionTurn(value,{picked=reflectionIntent(value),previousCue=null,repeat=false,recent=[]}={}){
 const text=String(value??'').normalize('NFKC').toLowerCase().replace(/[’']/gu,'').replace(/[.!?,]+/gu,' ').trim();
 if(['urgent','clinical','journal','enough'].includes(picked))return {action:picked};
 if(/^(?:(?:i (?:really )?(?:like|appreciate) (?:you|talking to you|chatting with you|loom)|you(?:re| are) (?:so )?(?:nice|sweet|kind|helpful))(?: loom)?|(?:thank(?:s| you))(?: loom| for listening)?)$/u.test(toSmallTalkText(value))){
  return {cue:previousCue,social:true,reply:"That's kind of you. I'm glad you like chatting with me."};
 }
 if(asksAboutLoom(value)){
  const text=toSmallTalkText(value),cue=picked?.cue;
  // “Tell me how u feel” describes Loom, not the user.
  const aboutUser=/\b(?:i(?:m| am)? (?:feel(?:ing)?|happy|sad|stressed|overwhelmed)|my day)\b/u.test(text);
  return {cue:aboutUser?cue??previousCue:previousCue,smallTalk:true,smallTalkCue:aboutUser?cue:null,reply:smallTalkAck(aboutUser?cue:null)};
 }
 if(/^(?:(?:hi|hey|hello|hiya|good morning|good afternoon|good evening)(?: loom)?)$/u.test(text))
  return {cue:null,greeting:true,reply:'Hi. I’m here. How are you feeling today?'};
 if(/\b(?:feeling better|feel better now|not feeling low anymore|not feeling down anymore|not sad anymore)\b/u.test(text))
  return {cue:'positive',reply:'I’m glad things feel a little better. Do you know what helped?'};
 if(/\b(?:nothing in particular|no clear reason|not sure why|dont know why|it just is)\b/u.test(text)&&previousCue)
  return {cue:previousCue,reply:'It’s okay not to know why. Is there anything that would make right now a little easier?'};
 if(/\b(?:just (?:want|need) to (?:talk|vent)|just listen|dont want advice|no advice)\b/u.test(text))
  return {cue:previousCue,reply:"Of course. I can listen without trying to fix it."};
 if(/^(?:both|a bit of both|emotional(?:ly)?|physical(?:ly)?)$/u.test(text)&&previousCue==='unwell')
  return {cue:'unwell',reply:text.startsWith('physic')
   ?"I'm sorry you're feeling off physically. What have you noticed, and when did it start?"
   :"That sounds hard. You can tell me a little about what's been going on, or just take a minute here."};
 if(picked&&typeof picked==='object'&&Object.hasOwn(followups,picked.cue))
  return {cue:picked.cue,focus:picked.focus,reply:followups[picked.cue][repeat?1:0]};
 if(Number.isInteger(picked)||['another','gentle','practical'].includes(picked))return {action:'prompt',picked};
 if(picked===null){
  const reply=phraseClarification(value,recent);
  if(reply)return {cue:previousCue,clarification:true,reply};
 }
 return {cue:previousCue,reply:repeat
  ? "You don't have to figure it out right now. I'm listening."
  : "I'm listening. What would you like me to understand about it?"};
}

const checkinFallbacks=[
 'I’m not sure I understood. Could you say it another way?',
 'Would you like to tell me what happened, or put it in a private note instead?',
 'I don’t want to guess what you mean. If it’s easier, start with one thing you want me to know.',
 'I don’t have a new on-device reply to add. You can write a private note or return to your check-in.'
];
export function localCheckinTurn(value,{picked=reflectionIntent(value),previousCue=null,recent=[]}={}){
 const typed=String(value??'').normalize('NFKC').trim();
 const text=typed.toLowerCase().replace(/[’']/gu,'').replace(/[.!?,]+/gu,' ').trim();
 const base=localReflectionTurn(typed,{picked,previousCue,recent,repeat:Boolean(picked?.cue&&picked.cue===previousCue)});
 if(base.action)return base;
 if(base.greeting)return recent.includes(base.reply)?{...base,reply:"Hey, I'm listening. What's on your mind?"}:base;
 if(base.social)return recent.includes(base.reply)?{...base,reply:"You're welcome. We can keep chatting if you'd like."}:base;
 if(base.smallTalk)return recent.includes(base.reply)?{...base,reply:"Still here with you. We can just chat."}:base;
 let reply;
 if(picked===null){
  if(previousCue==='unwell'&&/^(?:a bit of )?(?:both|bkth|btoh)(?: (?:kinda|kind of|i think))?$/u.test(text))
   reply='It sounds like a bit of both. Is there something you’ve noticed lately that you’d like to start with?';
  if(/^why(?: (?:do you ask|did you ask(?: that)?))?$/u.test(text))
   reply='I asked so I wouldn’t have to guess what you need. We can skip that question if you’d rather.';
  // The default in Take a moment remains available there; this check-in
  // never passes it off as a new answer to every unclassified message.
  reply??=base.reply.startsWith("I'm listening. What would")?null:base.reply;
 }else reply=base.reply;
 if(!reply||recent.includes(reply)){
  const options=base.cue&&followups[base.cue];
  reply=(picked&&typeof picked==='object'&&options?.find(line=>!recent.includes(line)))||
   checkinFallbacks.find(line=>!recent.includes(line))||checkinFallbacks.at(-1);
 }
 return {...base,reply};
}

// Curated IDs only, held in the current conversation. A tone may run out before
// the other tone; do not repeat it until the full topic has been explored.
function usePrompt(session,focus,tone){
 const lines=prompts[focus].lines;
 const deck=session.decks[focus]??={used:[],last:null};
 const cycled=deck.used.length===lines.length;
 if(cycled)deck.used=[];
 const candidates=lines.flatMap(([style],id)=>!deck.used.includes(id)&&(!tone||tone===style)?[id]:[]);
 const id=candidates.find(candidate=>!cycled||candidate!==deck.last)??candidates[0];
 if(id===undefined)return null;
 deck.used.push(id);deck.last=id;
 return id;
}
export function mountLoomChat({main,node,add,button,state,back,getAvatar,getPresence,writeJournal,controls,openHealthGuides,openNutritionDraft,openPartnerDateDraft,connectAi,casualSupported=false}){
 const isReflection=state.kind==='reflection';
 const shell=node('section',null,'loom-chat');shell.dataset.mode=state.kind;shell.dataset.session=String(state.token);
 const exit=backArrow(button,back,state.from==='Ask'?'Back to Ask Pia':'Back to '+state.from,'loom-chat-back');exit.id='loom-chat-back';
 const title=node('h1',isReflection?'Take a moment':'Ask Pia');title.id='loom-chat-title';title.tabIndex=-1;
 shell.setAttribute('aria-labelledby',title.id);
 const originLabel=node('p','Loom · On this device','muted');
 const avatar=()=>Object.assign(node('img'),{src:getAvatar(),alt:'',width:42,height:42});
 const heading=add(node('header',null,'loom-chat-top'),add(node('div',null,'loom-chat-top-inner'),exit,
  add(node('div',null,'loom-chat-title-group'),title,originLabel),controls));
 const body=node('div',null,'loom-chat-content');shell.append(heading,body);main.append(shell);
 add(body,chatMascot(node,getAvatar()));
 if(isReflection){
  const presence=getPresence();
  const session=state.reflection??={focus:null,decks:{},turns:[],ackCounts:{}};
  session.ackCounts??={};
  let automaticPending=null,nutritionPending=null;
  const available=casualSupported&&topicFollowupsSupported();
  const autoOn=()=>available&&!session.paused&&topicFollowupsEnabled()&&globalThis.navigator?.onLine!==false;
  const opening=node('div',null,'loom-chat-turn is-loom');
  add(opening,avatar(),add(node('div',null,'loom-chat-bubble'),
   node('p','Loom','eyebrow'),node('p',presence.greet+" What's on your mind?")));
  const thread=node('div',null,'loom-chat-reflection-thread');
  thread.setAttribute('aria-live','polite');
  const activity=node('div',null,'loom-reflection-typing');activity.hidden=true;
  const choices=node('div',null,'loom-chat-choices loom-suggestion-rail');choices.setAttribute('role','group');choices.setAttribute('aria-label','Reflection suggestions');
  const caution=node('p','Loom is not a therapist. If you are in immediate danger or need urgent help, contact your local emergency service.','loom-chat-caution muted');
  const composer=node('form',null,'loom-chat-composer loom-reflection-compose');
  const field=Object.assign(node('input'),{type:'text',name:'reflection-intent',autocomplete:'off',spellcheck:false,maxLength:350,
   placeholder:'Tell Loom what’s on your mind',required:true});
  const send=Object.assign(node('button','Reply','primary'),{type:'submit'});
  const typedStatus=node('p','','loom-chat-reflection-status loom-chat-bubble muted');typedStatus.setAttribute('role','status');
  field.setAttribute('aria-label','Message to Loom');
  add(composer,add(node('div',null,'field'),field),send);
  function choose(kind,original=null){
   cancelAutomatic();typedStatus.textContent='';
   const inferred=kind&&typeof kind=== 'object'?kind:null;
   const isTopic=Number.isInteger(kind)||Boolean(inferred);
   const focus=inferred?.focus??(isTopic?kind:(session.focus??0));
   const action=isTopic?null:toneActions.find(item=>item.key===kind);
   const tone=action&&action.key!=='another'?action.key:null;
   const id=usePrompt(session,focus,tone);
   if(id===null){
    typedStatus.textContent=tone==='gentle'
     ? 'That’s all the gentler prompts for this topic for now. Want something more practical, or a different topic?'
     : 'That’s all the practical prompts for this topic for now. Want something gentler, or a different topic?';
    return;
   }
   session.focus=focus;
   const cue=inferred?.cue;
   let ack=null;
   if(cue&&Object.hasOwn(acknowledgments,cue)){
    const lines=acknowledgments[cue],index=session.ackCounts[cue]??0;
    ack=lines[index%lines.length];session.ackCounts[cue]=index+1;
   }
   session.turns.push({focus,id,action:action?.key??null,inferred:Boolean(inferred),ack,user:original});
   if(session.turns.length>3)session.turns.shift();
   draw();
   const latest=thread.querySelector('.is-loom:last-child h2');
   latest?.focus({preventScroll:true});latest?.scrollIntoView({block:'nearest'});
  }
  function draw(){
   thread.replaceChildren();choices.replaceChildren();
   for(const turn of session.turns){
    if(Object.hasOwn(turn,'reply')){
     if(turn.user)add(thread,add(node('div',null,'loom-chat-turn is-you'),add(node('div',null,'loom-chat-bubble'),node('p','You','eyebrow'),node('p',turn.user))));
     if(turn.reply){
      const answer=node('h2',turn.reply,'loom-chat-reflection-answer');answer.tabIndex=-1;
      const message=add(node('div',null,'loom-chat-turn is-loom'),avatar(),add(node('div',null,'loom-chat-bubble'),node('p',turn.source==='ai'?'Pia · AI follow-up':'Pia · On device','eyebrow'),answer));
      message.dataset.replySource=turn.source||'local';thread.append(message);
     }
     continue;
    }
    const prompt=prompts[turn.focus];
    const label=turn.inferred?['A moment with my feelings','One small next step','Thinking about support'][turn.focus]:toneActions.find(item=>item.key===turn.action)?.label??prompt.label;
    const answer=node('h2',prompt.lines[turn.id][1],'loom-chat-reflection-answer');answer.tabIndex=-1;
    add(thread,add(node('div',null,'loom-chat-turn is-you'),node('p',turn.user??label,'loom-chat-bubble')),
     add(node('div',null,'loom-chat-turn is-loom'),avatar(),add(node('div',null,'loom-chat-bubble'),node('p','Pia · On device','eyebrow'),turn.ack&&node('p',turn.ack,'loom-chat-reflection-ack'),answer)));
   }
   if(nutritionPending&&openNutritionDraft){
    choices.append(button('Review food log',()=>openNutritionDraft(nutritionPending),'quiet loom-chat-choice'),
     button('Keep talking',()=>{nutritionPending=null;typedStatus.textContent='';draw();field.focus()},'quiet loom-chat-choice'));
    return;
   }
   if(session.focus===null){
    for(const [i,{label}] of prompts.entries()){
     choices.append(button(label,()=>choose(i),'quiet loom-chat-choice'));
    }
   }else{
    for(const {label,key} of toneActions)choices.append(button(label,()=>choose(key),'quiet loom-chat-choice'));
    choices.append(button('Pick a different topic',()=>{
     cancelAutomatic();session.focus=null;typedStatus.textContent='';draw();choices.querySelector('button')?.focus();
    },'quiet loom-chat-choice'));
   }
   if(session.clinical&&openHealthGuides)choices.append(button('Browse source-linked health guides',openHealthGuides,'quiet loom-chat-choice'));
   choices.append(button('Write privately in Journal',writeJournal,'quiet loom-chat-choice'));
  }
  function putTurn(turn){
   session.turns.push(turn);
   if(session.turns.length>4)session.turns.shift();
   draw();
   thread.querySelector('.is-loom:last-child')?.scrollIntoView({block:'nearest'});
   field.focus({preventScroll:true});
  }
  function hideTyping(){activity.hidden=true;activity.replaceChildren();}
  function cancelAutomatic(showFallback=false){
   if(!automaticPending)return;
   const pending=automaticPending;
   automaticPending=null;pending.abort.abort();hideTyping();
   if(showFallback&&shell.isConnected&&session.turns.at(-1)===pending.turn){
    pending.turn.reply=pending.localReply;draw();
   }
  }
  const consentChanged=event=>{
   if(event.key===null||event.key==='loom-ai-followups-consent-v1'){
    if(!topicFollowupsEnabled())cancelAutomatic(true);
    drawPreview();
   }
  };
  const activeLifetime=new AbortController();
  window.addEventListener('storage',consentChanged,{signal:activeLifetime.signal});
  for(const type of ['online','offline'])window.addEventListener(type,()=>{
   if(!autoOn())cancelAutomatic(true);
   drawPreview();
  },{signal:activeLifetime.signal});
  const watchRemoval=new MutationObserver(()=>{if(!shell.isConnected){cancelAutomatic();activeLifetime.abort();watchRemoval.disconnect();}});
  watchRemoval.observe(document.getElementById('main')||main,{childList:true,subtree:true});
  async function answerWithAI(topic,turn,localReply){
   const pending={turn,localReply,abort:new AbortController()};automaticPending=pending;
   activity.hidden=false;
   activity.append(createLoomLoader('Loom is thinking…',{compact:true}));
   let result;
   try{result=await topicFollowup(topic,pending.abort.signal)}catch{}
   if(automaticPending!==pending)return;
   automaticPending=null;hideTyping();
   if(pending.abort.signal.aborted||!shell.isConnected||session.turns.at(-1)!==turn)return;
   const connected=autoOn();
   const fromAI=connected&&usableAiQuestion(result,session.turns.slice(0,-1).map(item=>item.reply));
   turn.reply=fromAI?result.reply:localReply;
   turn.source=fromAI?'ai':'local';
   draw();drawPreview();
   thread.querySelector('.is-loom:last-child')?.scrollIntoView({block:'nearest'});
   if(connected&&!fromAI)typedStatus.textContent='AI is unavailable right now. This reply was made on this device.';
  }
  composer.addEventListener('submit',event=>{
   event.preventDefault();
   const message=field.value;if(!message.trim())return;
   cancelAutomatic(true);drawPreview();
   const picked=reflectionIntent(message);
   if(picked==='urgent'||picked==='clinical')nutritionPending=null;
   field.value='';session.clinical=false;typedStatus.textContent='';
   const repeated=picked&&typeof picked==='object'&&picked.cue===session.lastCue;
   const turn=localReflectionTurn(message,{picked,previousCue:session.lastCue,recent:session.turns.map(item=>item.reply),repeat:(repeated||picked===null)&&!session.lastWasFollowup});
   if(turn.action==='journal'){putTurn({user:message,reply:'Opening your private Journal.'});writeJournal();return}
   if(turn.action==='urgent'){
    putTurn({user:message,reply:urgentReflectionReply});
    return;
   }
   if(turn.action==='clinical'){medicalNotice();putTurn({user:message,reply:typedStatus.textContent});typedStatus.textContent='';return;}
   if(nutritionPending&&openNutritionDraft&&acceptsNutritionDraft(message)){openNutritionDraft(nutritionPending);return;}
   nutritionPending=null;
   const dateDraft=openPartnerDateDraft&&parsePartnerDateRequest(message,partnerDateKey());
   if(dateDraft){openPartnerDateDraft(dateDraft);return;}
   const food=parseNutritionDraft(message);
   if(food){
    nutritionPending=openNutritionDraft?food:null;
    putTurn({user:'Food log request',reply:nutritionPending?nutritionDraftOffer:nutritionTrackerUnavailable});return;
   }
   if(turn.action==='enough'){
    putTurn({user:message,reply:"We can leave it there for now. You can come back whenever you want."});
    return;
   }
   if(turn.action==='prompt'){choose(turn.picked,message);return}
   if(turn.cue)session.lastCue=turn.cue;
   if(Number.isInteger(turn.focus))session.focus=turn.focus;
   session.lastWasFollowup=Boolean((repeated||picked===null)&&!session.lastWasFollowup);
   const topic=autoOn()&&!followupsCoolingDown()?automaticQuestionTopic(picked,turn,message):null;
   const localTurn={user:message,reply:topic?null:turn.reply};
   putTurn(localTurn);
   if(topic)void answerWithAI(topic,localTurn,turn.reply);
  });
  function medicalNotice(){session.clinical=true;draw();typedStatus.textContent=clinicalReflectionReply;}
  const privacy=node('p',"Your words stay on this device. They aren't saved or sent.",'loom-reflection-privacy muted');
  const composerDock=add(node('div',null,'loom-reflection-dock'),privacy,choices,composer,caution);
  const preview=node('details',null,'loom-casual-preview');
  const pause=button('',()=>{
   session.paused=!session.paused;
   if(session.paused)cancelAutomatic(true);
   drawPreview();
  },'quiet loom-pause-ai');
  heading.querySelector('.loom-chat-title-group').after(pause);
  function drawPreview(){
   const on=available&&topicFollowupsEnabled();
   pause.hidden=!on;
   pause.textContent=session.paused?'Resume AI':'Pause AI';
   pause.setAttribute('aria-label',session.paused?'Resume AI for this chat':'Pause AI for this chat');
   const ready=autoOn()&&!followupsCoolingDown();
   originLabel.textContent=!on?'Loom · On this device':session.paused?'On device · AI paused':
    !autoOn()?'On device · Offline':!ready?'On device · AI unavailable':'Loom · Private chat with AI replies';
   privacy.textContent=ready?'Your words stay on this device. AI may reply to the broad topic only.':
     'Your words stay on this device. This chat isn’t saved.';
   preview.hidden=!available;
   preview.replaceChildren();
   if(preview.hidden){preview.open=false;return;}
   if(on){
    preview.append(node('summary',session.paused?'AI paused for this chat':'How AI follow-ups work'),node('p',followupDisclosure,'muted'));
    return;
   }
   preview.append(node('summary','AI follow-ups'),node('p',followupDisclosure,'muted'),
    button('Turn on AI follow-ups',()=>{
     connectAi?.(()=>{drawPreview();field.focus({preventScroll:true});});
    },'quiet'));
  }
  add(body,opening,available&&preview,thread,activity,typedStatus,composerDock);drawPreview();draw();
  // Keep the input within the visual viewport when a mobile overlay keyboard
  // does not resize the layout viewport. It is scoped to this conversation.
  if(window.visualViewport){
   const viewport=window.visualViewport;
   const lifetime=new AbortController(),{signal}=lifetime;
   const adjust=()=>{
    if(!shell.isConnected){lifetime.abort();removed.disconnect();return}
    const inset=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop);
    composerDock.style.setProperty('--loom-reflection-keyboard',document.activeElement===field&&viewport.scale<1.08&&inset>=70?Math.round(inset)+'px':'0px');
   };
   const removed=new MutationObserver(()=>{if(!shell.isConnected){lifetime.abort();removed.disconnect()}});
   removed.observe(main,{childList:true});
   for(const event of ['resize','scroll'])viewport.addEventListener(event,adjust,{passive:true,signal});
   for(const event of ['focus','blur'])field.addEventListener(event,adjust,{signal});
  }
 }
 return {shell,body,title};
}

export function animateLoomChat(shell,origin){
 if(!shell||!origin)return;
 // The paper opens from the actual control. Clip only during the transition,
 // so the final layout and native focus/scroll remain unchanged.
 const bounds=shell.getBoundingClientRect();
 const inset=(n,limit)=>Math.round(Math.max(0,Math.min(n,limit)));
 const top=inset(origin.top-bounds.top,bounds.height-1);
 const right=inset(bounds.right-origin.right,bounds.width-1);
 const bottom=inset(bounds.bottom-origin.bottom,bounds.height-1-top);
 const left=inset(origin.left-bounds.left,bounds.width-1-right);
 animate(shell,[{clipPath:'inset('+top+'px '+right+'px '+bottom+'px '+left+'px round 34px)',opacity:.75},
  {clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1}],310);
}
