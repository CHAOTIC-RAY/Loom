import {shift,validDate} from './model.js';
import {makePartnerDate,parsePartnerDateRequest} from './loom-partner-dates-model.js';

export const dateIdeas=['Dinner together','Coffee date','Sunset walk','Movie night'];
export const planningSteps=['title','place','day','time'];
export const planPrompts={title:'What kind of date sounds good?',place:'Where would you like to go?',day:'What day works for you?',time:'What time should I put down?'};
export function datePlanChoices(step,title){
 if(step==='title')return dateIdeas;
 if(step==='place')return [...datePlaceIdeas(title),'Decide later'];
 if(step==='day')return ['Today','Tomorrow'];
 if(step==='time')return ['6:00 pm','7:30 pm','Decide later'];
 return [];
}
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const clean=value=>String(value??'').trim().replace(/[\u0000-\u001f\u007f]+/gu,' ');
export function planningDay(value,today){
 const input=clean(value).toLowerCase().replace(/[.!?]$/u,'').replace(/^(?:on|this)\s+/u,'');
 if(validDate(input))return input;
 if(!validDate(today))return '';
 if(['today','tonight'].includes(input))return today;
 if(input==='tomorrow')return shift(today,1);
 const next=input.startsWith('next '),target=weekdays.indexOf(input.replace(/^next /u,''));
 if(target<0)return '';
 const n=new Date(today+'T12:00:00Z').getUTCDay(),delta=(target-n+7)%7;
 return shift(today,delta|| (next?7:0));
}
export function planningTime(value){
 const input=clean(value).toLowerCase().replace(/[!?]$/u,'').replace(/^at\s+/u,'').replace(/\./gu,'');
 if(input==='noon')return '12:00';
 if(input==='midnight')return '00:00';
 const match=/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/u.exec(input);
 if(!match||(!match[2]&&!match[3]))return '';
 let h=+match[1];if(match[3]){if(h<1||h>12)return '';h=h%12+(match[3]==='pm'?12:0)}
 return h<24?String(h).padStart(2,'0')+':'+(match[2]||'00'):'';
}
export function datePlanningRequest(text,today){
 const raw=clean(text);
 if(!/^(?:(?:hey (?:pia|loom|ember)[, ]+|please\s+|(?:can|could|would) you\s+|help me\s+|i(?:'d| would) like to\s+|i want to\s+|let'?s\s+))*plan\s+(?:a\s+|our\s+|my\s+)?(?:partner\s+)?(?:date(?:\s+night)?|night out)\b/iu.test(raw))return null;
 const parsed=parsePartnerDateRequest(raw,today);
 const day=raw.match(/\b(\d{4}-\d{2}-\d{2}|today|tonight|tomorrow|(?:(?:next|this)\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))[.!?]?$/iu);
 const title=parsed?.title&&!/^(?:with|for|on)\b/iu.test(parsed.title)&&!day?.[0].includes(parsed.title)?parsed.title:'';
 return {title,place:'',day:day?planningDay(day[1],today):'',time:''};
}
export function datePlaceIdeas(title){
 if(/walk|outdoor|picnic|beach/iu.test(title))return ['A beach walk','A nearby park','A waterfront spot'];
 if(/dinner|food|coffee|lunch|brunch/iu.test(title))return ['A café you both like','A quiet restaurant','At home'];
 if(/movie|film/iu.test(title))return ['The cinema','At home'];
 return ['A café you both like','Somewhere outdoors','At home'];
}
export function resolvePlanDetail(key,value,today){
 const input=clean(value);
 if(key==='title'||key==='place'){
  const limit=key==='title'?80:120;
  if(!input||input.length>limit)throw Error(key==='title'?'Give the plan a short name (up to 80 characters).':'Enter a place of up to 120 characters, or choose Decide later.');
  return input;
 }
 if(key==='day'){
  const day=planningDay(input,today);
  if(!day||day<today)throw Error('Choose today or a future date, like tomorrow, Friday, or 2026-12-20.');
  return day;
 }
 if(key==='time'){
  const time=planningTime(input);
  if(!time)throw Error('Try a time like 7:30 pm or 19:30, or choose Decide later.');
  return time;
 }
 throw Error('That is not a date detail.');
}
export function plannedDate(draft){
 return makePartnerDate({kind:'date',note:'',repeat:'none',...draft});
}
