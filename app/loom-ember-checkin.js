import {listedMood} from './loom-moods.js';
import {automaticQuestionTopic,localCheckinTurn,reflectionIntent} from './loom-chat.js';

// Recognize a firsthand, single emotion for review, not an instruction to save.
export function emberMoodRequest(value){
 const text=String(value??'').normalize('NFKC').toLowerCase().replace(/[’‘]/gu,"'").trim()
  .replace(/[.!?,]+$/u,'').replace(/\s+/gu,' ');
 const trailing=/[, ]+(?:please )?(?:can|could|would) (?:you|u) (?:log|record|save) (?:it|that|my mood)(?: please)?$/u;
 const head=/^(?:please )?(?:(?:can|could|would) (?:you|u) )?(?:log|record|save) (?:(?:my )?(?:mood|feeling) (?:as )?)?/u;
 const explicit=trailing.test(text)||head.test(text);
 const phrase=text.replace(trailing,'').replace(head,'').replace(/^(?:i'm|i am|im|in|i feel|feeling|feel|my mood is) /u,'')
  .replace(/^feeling /u,'').replace(/^(?:(?:really|so|quite|very|a bit|a little) )+/u,'').replace(/ (?:today|right now)$/u,'');
 const mood=listedMood(phrase==='mad'&&phrase!==text?'angry':phrase);
 return mood?{mood,explicit}:null;
}
export function emberReflection(text,recent=[],previousCue=null){
 const picked=reflectionIntent(text);
 const request=emberMoodRequest(text);
 // “Mad” alone is ambiguous. Only treat it as anger when the strict
 // first-person/explicit mood matcher has recognized the full phrase.
 const effective=picked??(request?.mood==='Angry'?{focus:0,cue:'frustrated'}:null);
 const turn=localCheckinTurn(text,{picked:effective,previousCue,recent});
 const negated=/(?:^|\b)(?:not|never|no longer) (?:really |very |that )?(?:angry|mad|sad|worried|anxious|frustrated|happy)\b/iu.test(text);
 const topic=String(text).length<=350&&!request?.explicit&&!negated?automaticQuestionTopic(effective,turn,text):null;
 return {turn:negated&&!turn.action?{reply:'How would you describe what you’re feeling instead?'}:turn,topic,request};
}
