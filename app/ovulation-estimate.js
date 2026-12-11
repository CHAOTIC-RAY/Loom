import {dateKey,delta,periodOn,shift,validDate} from './model.js';

import {pillEstimatePaused} from './loom-pill-catalog.js';

// Calendar-only approximation, never a confirmation or a contraceptive tool.
// ASRM calendar method: estimate ovulation about 14 days before the next period.
// https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/
// Loom's history/range gates below are conservative product rules, not clinical cutoffs.
const MIN_INTERVAL=21,MAX_INTERVAL=35,MAX_SPREAD=7,LUTEAL_REFERENCE_DAYS=14;

export function estimatedOvulation(data,today=dateKey()){
 const settings=data.settings??{};
 if(!validDate(today)||settings.mode==='pill'||pillEstimatePaused(settings.profile)||settings.profile?.context?.some(x=>x==='hormonal-bc'||x==='pcos'))return null;
 const starts=[...new Set(data.periods.filter(p=>p.kind==='period'&&validDate(p.start)&&p.start<=today).map(p=>p.start))].sort().slice(-4);
 if(starts.length<4)return null;
 const intervals=starts.slice(1).map((start,i)=>delta(start,starts[i])).sort((a,b)=>a-b);
 if(intervals[0]<MIN_INTERVAL||intervals[2]>MAX_INTERVAL||intervals[2]-intervals[0]>MAX_SPREAD)return null;
 const last=starts[3],expectedPeriod=shift(last,intervals[1]),date=shift(expectedPeriod,-LUTEAL_REFERENCE_DAYS);
 if(today>=expectedPeriod||periodOn(data,date))return null;
 // Ignore cycles whose training history or forecast overlaps a tracked pill schedule.
 if(data.packs?.some(p=>validDate(p.start)&&p.start<expectedPeriod&&shift(p.start,p.count+p.breakDays-1)>=starts[0]))return null;
 if(Object.entries(data.calendarMarks??{}).some(([day,mark])=>day>=last&&day<=today&&mark.ovulationEstimate===true))return null;
 return {date,expectedPeriod,cycleLength:intervals[1]};
}
