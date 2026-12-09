
import {dailyGreetingOptions,greetingContext,renderGeneratedGreetings} from './loom-greetings.js';

// The greeting uses today's local time, today's chosen mood and dated observations.
// Navigating to a historical entry does not make its private details today's greeting.
export function loomPresence(data,now=new Date(),{greetingIndex=0,generated=null}={}){
 const context=greetingContext(data,now);
 const moodStyles={
  bright:['bright','A little bright today','Want to bottle a good moment, or learn something new?','journal'],
  steady:['steady','Steady and curious',"Want to check in, or follow something you're curious about?",'cycle-days'],
  gentle:['gentle','In a gentle mood','We can keep it simple. Want a quiet moment, or one clear thing to read?','mood-and-cycle'],
  quiet:['quiet','Keeping it quiet','Nothing to rush. We can start with one small thing.','journal'],
 };
 const base=context.period==='night'||context.period==='evening'?
  ['quiet','Keeping it quiet','Want a quiet moment or a short read?','journal']:
  ['curious','A moment for you','What would you like to make room for today?','cycle-days'];
 const period=context.phase==='period-recorded';
 const style=moodStyles[context.mood]||(period?['gentle','A moment for you','Want to check in with yourself, or find a short read?','comfort']:base);
 const local=renderGeneratedGreetings(generated,context);
 const greetings=local||dailyGreetingOptions(context);
 const index=Number.isInteger(greetingIndex)&&greetingIndex>=0&&greetingIndex<4?greetingIndex:0;
 return {time:context.period==='afternoon'?'day':context.period,period:context.period,greet:greetings[index],greetings,greetingSource:local?'generated':'on-device',
  style:style[0],label:style[1],prompt:style[2],guide:period?'comfort':style[3],cycleLabel:context.cycleLabel};
}
