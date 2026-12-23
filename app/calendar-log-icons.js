import {periodOn,dischargeOn} from './model.js';

export const calendarMarkerKinds=Object.freeze([
 {key:'period',label:'Menstruation'},
 {key:'expected',label:'Estimated period'},
 {key:'discharge',label:'Discharge'},
 {key:'private',label:'Private marker'},
 {key:'bleeding',label:'Bleeding'},
 {key:'ovulationEstimate',label:'Estimated ovulation'},
 {key:'sex',label:'Sex logged'},
 {key:'partnerDate',label:'Partner date'},
]);
const doseLabels={taken:'Pill taken',skipped:'Pill skipped'};
const hasText=value=>typeof value==='string'&&Boolean(value.trim());

export function calendarDateMarkers(data,date,{privateHome=false,prediction=null}={}){
 if(privateHome)return [];
 const bleeding=periodOn(data,date),privateMarks=data.calendarMarks?.[date],markers=[];
 if(bleeding?.kind==='period')markers.push('period');
 else if(bleeding?.kind==='bleeding')markers.push('bleeding');
 if(!bleeding&&prediction?.expectedPeriod<=date&&date<=prediction.end)markers.push('expected');
 if(dischargeOn(data,date))markers.push('discharge');
 if(privateMarks?.marker)markers.push('private');
 if(privateMarks?.ovulationEstimate===true||prediction?.date===date)markers.push('ovulationEstimate');
 if(privateMarks?.sex===true)markers.push('sex');
 if(!data.settings?.demo&&!data.settings?.discreet&&data.partnerDateDays?.has(date))markers.push('partnerDate');
 return markers;
}

export function calendarLogs(data,date,{privateHome=false,prediction=null}={}){
 if(privateHome)return [];
 const bleeding=periodOn(data,date),entry=data.entries[date],dose=data.pills[date],logs=[];
 if(bleeding||hasText(entry?.flow))logs.push({key:'cycle',label:bleeding?(bleeding.kind==='period'?'Menstruation logged':'Bleeding logged'):'Flow logged'});
 for(const key of calendarDateMarkers(data,date,{prediction})){
  if(key==='ovulationEstimate'&&data.calendarMarks?.[date]?.ovulationEstimate!==true)logs.push({key,label:'Estimated ovulation from cycle history'});
  else if(!['period','bleeding'].includes(key))logs.push(calendarMarkerKinds.find(kind=>kind.key===key));
 }
 if(hasText(entry?.mood))logs.push({key:'mood',label:'Mood logged'});
 if(dose==='taken'||dose==='skipped')logs.push({key:dose,label:doseLabels[dose]});
 if(hasText(entry?.energy))logs.push({key:'energy',label:'Energy logged'});
 if(Array.isArray(entry?.symptoms))logs.push({key:'symptoms',label:entry.symptoms.length?'Symptoms logged':'No symptoms logged'});
 if(hasText(entry?.notes))logs.push({key:'notes',label:'Note saved'});
 if(hasText(entry?.desire))logs.push({key:'check',label:'Other check-in saved'});
 return logs;
}

const svgNS='http://www.w3.org/2000/svg';
export function calendarDateBadge(node,value,markers=[]){
 const frame=node('span',null,'calendar-date-badge');
 frame.setAttribute('aria-hidden','true');
 for(const marker of markers){
  if(marker==='partnerDate'){
   const svg=document.createElementNS(svgNS,'svg'), shape=document.createElementNS(svgNS,'path');
   svg.setAttribute('class','calendar-date-art calendar-partnerDate-shape'+(markers.includes('sex')?' calendar-date-glow':''));
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('focusable','false');
   shape.setAttribute('d','M4 5h13a1 1 0 0 1 .7 1.7L11.5 13v5h3a1 1 0 1 1 0 2h-8a1 1 0 1 1 0-2h3v-5L3.3 6.7A1 1 0 0 1 4 5Zm16-3 .8 2.2L23 5l-2.2.8L20 8l-.8-2.2L17 5l2.2-.8L20 2Z');
   svg.append(shape);frame.append(svg);
  }else if(marker==='sex'){
   const heart=document.createElementNS(svgNS,'svg');
   heart.setAttribute('class','calendar-date-art calendar-sex-shape');
   heart.setAttribute('viewBox','0 0 40 38');
   heart.setAttribute('focusable','false');
   const shape=document.createElementNS(svgNS,'path');
   shape.setAttribute('d','M20 33C18.9 32 4.1 23.4 4.1 13.8C4.1 6.4 13.1 2.6 20 9.5C26.9 2.6 35.9 6.4 35.9 13.8C35.9 23.4 21.1 32 20 33Z');
   heart.append(shape);frame.append(heart);
  }else{
   frame.append(node('span',null,'calendar-date-art calendar-'+marker+'-shape'));
  }
 }
 if(value!==null)frame.append(node('span',value,'calendar-date-number'));
 return frame;
}
