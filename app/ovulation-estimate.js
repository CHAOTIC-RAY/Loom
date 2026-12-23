import {dateKey,delta,periodOn,shift,validDate} from './model.js';
import {cycleEffectInfo,cycleMedicationInfo} from './loom-pill-catalog.js';

// Calendar-only approximation, never confirmation or a contraceptive tool.
// https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/
// These conservative history gates are product rules, not clinical cutoffs.
const MIN_INTERVAL=21,MAX_INTERVAL=35,MAX_SPREAD=7,LUTEAL_REFERENCE_DAYS=14;
const hormonalPacks=data=>(data.packs??[]).filter(p=>p.cycleHormonal===true&&validDate(p.start))
 .map(p=>({start:p.start,end:shift(p.start,p.count+p.breakDays-1)}));
const overlap=(pack,start,end)=>pack.start<=end&&pack.end>=start;

export function cycleMedicationForDates(data,start,end=start,now=dateKey()){
 // Do not project today's undated profile onto a specific historical date.
 return (validDate(end)&&end>=now?cycleMedicationInfo(data.settings?.profile):null)??
  (hormonalPacks(data).some(p=>overlap(p,start,end))?cycleEffectInfo('hormone-pack'):null);
}
export function cycleDateKind(data,start,end=start,now=dateKey()){
 if(!validDate(start)||!validDate(end))return 'period';
 if(cycleMedicationForDates(data,start,end,now))return 'bleeding';
 if(end<now&&cycleMedicationInfo(data.settings?.profile))return null;
 return 'period';
}
export function updateCycleProfile(data,profile,now=dateKey()){
 if(validDate(now)&&cycleMedicationInfo(data.settings.profile)&&!cycleMedicationInfo(profile)){
  // Settings removal is not evidence of when use stopped or ovulation returned.
  // Do not lean on older dates to restart a calendar forecast.
  data.settings.cycleRestartAfter=now;
 }
 data.settings.profile=profile;
}
export function ovulationForecast(data,today=dateKey()){
 if(!validDate(today))return {estimate:null,reason:'invalid-date'};
 const hormone=cycleMedicationForDates(data,today,today,today);
 const pause=(reason,info)=>({estimate:null,reason,...(info?{info}:{})});
 if(hormone)return pause('medication',hormone);
 if(data.settings?.profile?.context?.includes('pcos'))return pause('pcos');
 const packs=hormonalPacks(data);
 // Wait for a full history outside the latest dated hormone pack; don't mix
 // records from before and after it. The pack dates are not a medical recovery interval.
 const latestHormoneEnd=packs.filter(p=>p.end<today).map(p=>p.end).sort().at(-1);
 const medicationChange=data.settings?.cycleRestartAfter;
 const restart=validDate(medicationChange)&&(!latestHormoneEnd||medicationChange>=latestHormoneEnd);
 const cutoff=restart?medicationChange:latestHormoneEnd;
 const starts=[...new Set(data.periods.filter(p=>p.kind==='period'&&validDate(p.start)&&p.start<=today&&
  (!cutoff||p.start>cutoff)).map(p=>p.start))].sort().slice(-4);
 if(starts.length<4)return restart?pause('profile-restart'):latestHormoneEnd?pause('medication',cycleEffectInfo('hormone-pack')):pause('history');
 const intervals=starts.slice(1).map((start,i)=>delta(start,starts[i])).sort((a,b)=>a-b);
 if(intervals[0]<MIN_INTERVAL||intervals[2]>MAX_INTERVAL||intervals[2]-intervals[0]>MAX_SPREAD)return pause('variable-history');
 const last=starts[3],expectedPeriod=shift(last,intervals[1]),date=shift(expectedPeriod,-LUTEAL_REFERENCE_DAYS);
 if(today>=expectedPeriod)return pause('outdated');
 if(periodOn(data,date))return pause('bleeding');
 if(packs.some(p=>overlap(p,starts[0],expectedPeriod)))return pause('medication',cycleEffectInfo('hormone-pack'));
 if(Object.entries(data.calendarMarks??{}).some(([day,mark])=>day>=last&&day<=today&&mark.ovulationEstimate===true))return pause('manual');
 return {estimate:{date,expectedPeriod,cycleLength:intervals[1]},reason:null};
}
export function estimatedOvulation(data,today=dateKey()){
 return ovulationForecast(data,today).estimate;
}

// Calendar previews are separate from reminder and partner-sharing eligibility.
// Use a starting reference only until observed intervals are available.
export function calendarForecast(data,today=dateKey()){
 const {reason}=ovulationForecast(data,today);
 if(![null,'history','outdated','manual','bleeding'].includes(reason))return null;
 const periods=data.periods.filter(p=>p.kind==='period'&&p.start<=today)
  .sort((a,b)=>b.start.localeCompare(a.start)).slice(0,4);
 if(!periods.length)return null;
 const median=values=>{
  values.sort((a,b)=>a-b);
  const i=Math.floor(values.length/2);
  return Math.round((values[i]+values[(values.length-1)-i])/2);
 };
 const gaps=periods.slice(1).map((p,i)=>delta(periods[i].start,p.start));
 if(gaps.some(n=>n<MIN_INTERVAL||n>MAX_INTERVAL)||Math.max(...gaps)-Math.min(...gaps)>MAX_SPREAD)return null;
 const cycleLength=gaps.length?median(gaps):28;
 const lengths=periods.filter(p=>!p.ongoing&&!(p.start===today&&p.end===today)).map(p=>delta(p.end,p.start)+1);
 const duration=lengths.length?median(lengths):5;
 const last=periods[0],expectedPeriod=shift(last.start,cycleLength),end=shift(expectedPeriod,duration-1);
 if(end<today||expectedPeriod<=last.end||duration>=cycleLength||
    hormonalPacks(data).some(p=>overlap(p,periods.at(-1).start,end)))return null;
 const manual=Object.entries(data.calendarMarks??{}).find(([day,row])=>day>=last.start&&day<=today&&row.ovulationEstimate);
 const guess=shift(expectedPeriod,-LUTEAL_REFERENCE_DAYS);
 return {expectedPeriod,end,cycleLength,samples:gaps.length,
  date:manual?.[0]??(periodOn(data,guess)?null:guess),manual:Boolean(manual)};
}
