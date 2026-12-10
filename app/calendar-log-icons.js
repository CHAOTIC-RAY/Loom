import {periodOn} from './model.js';
import {floralIcon} from './floral-icons.js';

// Small glyphs in both calendars use the same order and meanings. Scheduled
// pills and estimated cycle phases are deliberately not treated as logs.
export const calendarLogTypes=Object.freeze({
 cycle:{label:'Period / flow',icon:'calendar-drop'},
 mood:{label:'Mood',icon:'calendar-mood'},
 taken:{label:'Pill taken',icon:'calendar-pill'},
 skipped:{label:'Pill skipped',icon:'calendar-pill-skipped'},
 energy:{label:'Energy',icon:'energy'},
 symptoms:{label:'Symptoms',icon:'symptoms'},
 notes:{label:'Note',icon:'notes'},
 check:{label:'Other check-in',icon:'journal'},
});
const hasText=value=>typeof value==='string'&&Boolean(value.trim());
export function calendarLogs(data,date,{privateHome=false}={}){
 if(privateHome)return [];
 const bleeding=periodOn(data,date),entry=data.entries[date],dose=data.pills[date],logs=[];
 if(bleeding||hasText(entry?.flow))logs.push({key:'cycle',label:bleeding?(bleeding.kind==='period'?'Period logged':'Bleeding logged'):'Flow logged'});
 if(hasText(entry?.mood))logs.push({key:'mood',label:'Mood logged'});
 if(dose==='taken'||dose==='skipped')logs.push({key:dose,label:calendarLogTypes[dose].label});
 if(hasText(entry?.energy))logs.push({key:'energy',label:'Energy logged'});
 if(Array.isArray(entry?.symptoms))logs.push({key:'symptoms',label:entry.symptoms.length?'Symptoms logged':'No symptoms logged'});
 if(hasText(entry?.notes))logs.push({key:'notes',label:'Note saved'});
 if(hasText(entry?.desire))logs.push({key:'check',label:'Other check-in saved'});
 return logs;
}
export function calendarLogIcon(key){
 const icon=floralIcon(calendarLogTypes[key].icon,'calendar-log-icon log-'+key);
 icon.dataset.logType=key;
 return icon;
}
export function calendarLogMarks(node,logs){
 const row=node('span',null,'calendar-log-marks');
 row.setAttribute('aria-hidden','true');
 const size=logs.length>3?2:logs.length;
 for(const {key} of logs.slice(0,size))row.append(calendarLogIcon(key));
 if(size<logs.length)row.append(node('span','+'+(logs.length-size),'calendar-log-overflow'));
 return row;
}
