import {periodOn} from './model.js';

export const calendarMarkerKinds=Object.freeze([
 {key:'period',label:'Menstruation'},
 {key:'bleeding',label:'Bleeding'},
 {key:'ovulationEstimate',label:'Estimated ovulation'},
 {key:'sex',label:'Sex logged'},
]);
const doseLabels={taken:'Pill taken',skipped:'Pill skipped'};
const hasText=value=>typeof value==='string'&&Boolean(value.trim());

export function calendarDateMarkers(data,date,{privateHome=false,prediction=null}={}){
 if(privateHome)return [];
 const bleeding=periodOn(data,date),privateMarks=data.calendarMarks?.[date],markers=[];
 if(bleeding?.kind==='period')markers.push('period');
 else if(bleeding?.kind==='bleeding')markers.push('bleeding');
 if(privateMarks?.ovulationEstimate===true||prediction?.date===date)markers.push('ovulationEstimate');
 if(privateMarks?.sex===true)markers.push('sex');
 return markers;
}

export function calendarLogs(data,date,{privateHome=false,prediction=null}={}){
 if(privateHome)return [];
 const bleeding=periodOn(data,date),entry=data.entries[date],dose=data.pills[date],logs=[];
 if(bleeding||hasText(entry?.flow))logs.push({key:'cycle',label:bleeding?(bleeding.kind==='period'?'Menstruation logged':'Bleeding logged'):'Flow logged'});
 for(const key of calendarDateMarkers(data,date,{prediction})){
  if(key==='ovulationEstimate'&&data.calendarMarks?.[date]?.ovulationEstimate!==true)logs.push({key,label:'Estimated ovulation from cycle history'});
  else if(key==='ovulationEstimate'||key==='sex')logs.push(calendarMarkerKinds.find(kind=>kind.key===key));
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
  if(marker==='sex'){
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
