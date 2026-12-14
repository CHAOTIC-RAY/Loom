import {dateKey, periodOn, shift, validDate} from './model.js';
import {cycleMedicationForDates, ovulationForecast} from './ovulation-estimate.js';

export const reminderBits = {mood:1, games:2, before:4, expected:8, follicular:16, ovulation:32, luteal:64, sharedPeriod:128, sharedOvulation:256};
const b = reminderBits;

export function ownerCycleReminders(data, day = dateKey()){
 if(!validDate(day)||!data||data.settings?.demo||data.settings?.discreet||data.settings?.mode==='pill'||
    cycleMedicationForDates(data,day,day,day))return {};
 let forecast=ovulationForecast(data,day).estimate;
 // Predictions expire on their due date. Keep only the already expected check-in,
 // if today's records do not contradict it. Never roll an expired date forward.
 if(!forecast&&!periodOn(data,day)&&!data.calendarMarks?.[day]?.ovulationEstimate){
  const previous=ovulationForecast(data,shift(day,-1)).estimate;
  if(previous?.expectedPeriod===day)return {[day]:b.expected};
 }
 if(!forecast)return {};
 const range={};
 const add=(date,bit)=>{
  if(date>=day&&date<=forecast.expectedPeriod&&!periodOn(data,date)&&!cycleMedicationForDates(data,date,date,day))
   range[date]=(range[date]||0)|bit;
 };
 const latest=data.periods.filter(record=>record.kind==='period'&&record.start<=day)
  .sort((a,c)=>c.start.localeCompare(a.start))[0];
 if(latest&&shift(latest.end,1)<forecast.date)add(shift(latest.end,1),b.follicular);
 add(forecast.date,b.ovulation);
 add(shift(forecast.date,1),b.luteal);
 add(shift(forecast.expectedPeriod,-2),b.before);
 add(forecast.expectedPeriod,b.expected);
 return range;
}

export function sharedCycleReminders(snapshot,rows,day=dateKey()){
 // A shared cycle day is not a phase. Use only today's verified shared status
 // or today's explicit estimate marker, never yesterday's or a future marker.
 if(!validDate(day)||snapshot?.v!==2||snapshot.day!==day||!Number.isInteger(snapshot.cycleDay)||
    snapshot.cycleDay<1||snapshot.cycleDay>365)return {};
 if(snapshot.stage==='period-recorded')return snapshot.cycleDay===1?{[day]:b.sharedPeriod}:{};
 const marks=rows?.find(row=>row[0]===day)?.[1];
 return snapshot.stage==='cycle-day'&&marks?.includes('ovulationEstimate')&&!marks.includes('period')
  ?{[day]:b.sharedOvulation}:{};
}
