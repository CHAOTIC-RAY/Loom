import {dateKey,cycle,normalizeMemory,periodOn} from './model.js';

// Expression and prompts only. No phase, hormone level, or feeling is inferred.
export function loomPresence(data,now=new Date(),{date=dateKey(now)}={}){
 const h=now.getHours(), day=date;
 const time=h<5?'night':h<12?'morning':h<18?'day':'evening';
 const greets={night:'Up late?',morning:'Good morning',day:'Good afternoon',evening:'Good evening'};
 const privateMode=!!data?.settings?.discreet;
 const name=privateMode?'':normalizeMemory(data?.settings?.memory).name;
 const mood=privateMode?null:data?.entries?.[day]?.mood;
 const reading=privateMode||data?.settings?.mode!=='cycle'?null:cycle(data,day);
 const period=Boolean(reading&&periodOn(data,day)?.kind==='period');
 const moodStyles={
  'Happy':['bright','A little bright today','Want to bottle a good moment, or learn something new?','journal'],
  'Steady':['steady','Steady and curious','Want to check in, or follow something you’re curious about?','cycle-days'],
  'Tender':['gentle','In a gentle mood','We can keep it simple. Want a quiet moment, or one clear thing to read?','mood-and-cycle'],
  'Low energy':['quiet','Keeping it quiet','Nothing to rush. We can start with one small thing.','journal'],
 };
 const base=time==='night'||time==='evening'?
  ['quiet','Keeping it quiet','Want a quiet moment or a short read?','journal']:
  ['curious','Feeling curious','What would you like to make room for today?','cycle-days'];
 const style=(Object.hasOwn(moodStyles,mood)?moodStyles[mood]:null)||(period?['gentle','In a gentle mood','Want to check in with yourself, or find a short read?','comfort']:base);
 const greet=time==='night'?(name?'Up late, '+name+'?':greets[time]):greets[time]+(name?', '+name:'')+'.';
 return {time,greet,style:style[0],label:style[1],prompt:style[2],guide:period?'comfort':style[3],
  cycleLabel:reading&&reading.day>0&&reading.day<=365?(period?'Recorded period':'Cycle day '+reading.day+' · from your log'):null};
}
