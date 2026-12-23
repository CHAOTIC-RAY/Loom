import {normalizePillLabel} from './loom-pill-catalog.js';

export {moods} from './loom-moods.js';
export const symptoms=['Cramps','Headache','Tender breasts','Bloating','Acne','Fatigue','Back pain','Nausea','Mood changes','Spotting','Changes in discharge','Sleep changes','Diarrhea','Irritation'];
export const forms={Happy:'Peony',Steady:'Tulip',Tender:'Poppy','Low energy':'Cosmos'};
export const flows=['Light','Medium','Heavy'];
export function dateKey(d=new Date()){return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===s}
export function delta(a,b){return validDate(a)&&validDate(b)?(Date.parse(a)-Date.parse(b))/86400000:NaN}
export function shift(s,n){return new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)}
export function pretty(s,options={month:'short',day:'numeric'}){return new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{...options,timeZone:'UTC'})}
export function week(s){const i=(new Date(s+'T12:00:00Z').getUTCDay()+6)%7;return Array.from({length:7},(_,j)=>shift(s,j-i))}
export const desireLevels=Object.freeze(['Lower than usual','About usual','Higher than usual']);
export const profileGoals=Object.freeze(['cycle','pills','mood','desire','hormones']);
export const profileContexts=Object.freeze(['pcos','hormonal-bc','hormone-meds','clinician-care']);
export const memoryTopics=Object.freeze(['cycle','pills','mood','desire','hormones']);
export const emptyMemory=()=>({name:'',notes:'',topics:[]});
export function normalizeMemory(input){
 const value=input&&typeof input==='object'?input:{};
 const clean=(s,max)=>typeof s==='string'?s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/gu,'').trim().slice(0,max):'';
 return {name:clean(value.name,28).replace(/\s+/gu,' '),notes:clean(value.notes,600),
  topics:Array.isArray(value.topics)?[...new Set(value.topics.filter(x=>memoryTopics.includes(x)))]:[]};
}
export function memoryGuidePrefs(data){
 const profile=profilePreferences(data), memory=normalizeMemory(data?.settings?.memory);
 return {...profile,focus:[...new Set([...memory.topics,...profile.focus])]};
}
export const emptyProfile=()=>({goals:[],pillTracking:null,context:[],checkinStyle:null,completed:false});
const knownOptions=(input,allowed)=>Array.isArray(input)?[...new Set(input.filter(x=>allowed.includes(x)))]:[];
export function normalizeProfile(value){
 const v=value&&typeof value==='object'?value:{};
 const goals=knownOptions(v.goals,profileGoals),pillTracking=typeof v.pillTracking==='boolean'?v.pillTracking:null;
 const context=knownOptions(v.context,profileContexts),checkinStyle=['brief','reflective'].includes(v.checkinStyle)?v.checkinStyle:null;
 // Legacy builds did not mark completion: meaningful saved choices indicate the flow was finished.
 const completed=typeof v.completed==='boolean'?v.completed:Boolean(goals.length||context.length||pillTracking!==null||checkinStyle);
 const pillProduct=normalizePillLabel(v.pillProduct);
 return {goals,pillTracking,context,checkinStyle,completed,...(pillProduct?{pillProduct}:{})};
}
const goalGuideIds={cycle:['cycle-days','flow'],pills:['pill-record','bleeding'],mood:['journal'],desire:['intimacy'],hormones:['changes','questions']};
const contextGuideIds={pcos:['pcos','questions'],'hormonal-bc':['pill-record','bleeding'],'hormone-meds':['questions'],'clinician-care':['questions']};
export function profilePreferences(data){
 // These are explicit interests, not inferred conditions or health predictions.
 const p=normalizeProfile(data?.settings?.profile);
 const focus=[...new Set([...p.goals,...(p.pillTracking===true?['pills']:[])])];
 const guideIds=[...new Set([...p.context.flatMap(x=>contextGuideIds[x]),...focus.flatMap(x=>goalGuideIds[x])])];
 return {...p,focus,guideIds};
}

export const blank=()=>({version:1,periods:[],discharges:[],entries:{},pills:{},packs:[],bookmarks:[],readMessages:[],goals:[],settings:{reduced:false,reminder:null,mode:'cycle',rtl:false,demo:false,discreet:false,theme:'system',autoCheck:true,profile:null,memory:emptyMemory()}});
export function migrate(v){if(!v)return blank();if(v.version!==1)throw Error('This data version is not supported.');const d=blank();return {...d,...v,settings:{...d.settings,...v.settings,profile:v.settings?.profile==null?null:normalizeProfile(v.settings.profile),memory:normalizeMemory(v.settings?.memory)}}}
// Sensitive calendar observations are device-only and held outside the journal/backup object.
export function updateCalendarMarks(table,date,value,today){
 if(!validDate(date)||date<'1900-01-01'||date>today)throw Error('Choose today or an earlier date.');
 if(typeof value?.sex!=='boolean'||typeof value?.ovulationEstimate!=='boolean')throw Error('Invalid calendar marks.');
 const next={...table},row={};
 if(value.sex){
  row.sex=true;
  const categories=knownOptions(value.categories,sexCategories);
  if(categories.length)row.categories=categories;
 }
 if(typeof value.marker==='string'&&value.marker.trim())row.marker=value.marker.trim().slice(0,80);
 if(value.ovulationEstimate)row.ovulationEstimate=true;
 if(Object.keys(row).length)next[date]=row;else delete next[date];
 return next;
}
export function periodOn(d,s){return d.periods.find(p=>p.start<=s&&s<=p.end)}
export function cycle(d,s){const p=[...d.periods].filter(p=>p.kind==='period'&&p.start<=s).sort((a,b)=>b.start.localeCompare(a.start))[0];return p?{start:p.start,day:delta(s,p.start)+1,bleeding:!!periodOn(d,s)}:null}
export function periodRecord(d,p,today){if(!validDate(p.start)||!validDate(p.end)||p.start>p.end||p.end>today)throw Error('Choose valid dates up to today, with the start first.');if(d.periods.some(x=>x.id!==p.id&&x.start<=p.end&&x.end>=p.start))throw Error('Those dates overlap a saved entry. Edit that entry instead.');const kind=p.kind==='bleeding'?'bleeding':'period';
 if(kind!=='period'||!flows.includes(p.flow)){p={...p};delete p.flow}
 d.periods=[...d.periods.filter(x=>x.id!==p.id),{...p,kind}].sort((a,b)=>b.start.localeCompare(a.start))}
export function cycleStats(d){const a=d.periods.filter(p=>p.kind==='period').sort((x,y)=>y.start.localeCompare(x.start));const gaps=a.slice(0,-1).map((p,i)=>delta(p.start,a[i+1].start));return {last:gaps[0]??null,length:a[0]?delta(a[0].end,a[0].start)+1:null,range:gaps.length>1?[Math.min(...gaps),Math.max(...gaps)]:null,samples:gaps.length}}
export function packAt(d,s){return d.packs.find(p=>delta(s,p.start)>=0&&delta(s,p.start)<p.count+p.breakDays)}
export function packDay(d,s){const p=packAt(d,s);if(!p)return null;const day=delta(s,p.start)+1;return {p,day,total:p.count+p.breakDays,scheduled:day<=p.count}}
export function packRecord(d,p,today){const name=p.name.trim();if(!name||!validDate(p.start)||!Number.isInteger(p.count)||p.count<1||p.count>120||!Number.isInteger(p.breakDays)||p.breakDays<0||p.breakDays>30)throw Error('Enter the pack name, start date and confirmed schedule.');const end=shift(p.start,p.count+p.breakDays-1);if(d.packs.some(x=>x.id!==p.id&&x.start<=end&&shift(x.start,x.count+x.breakDays-1)>=p.start))throw Error('That pack overlaps another saved pack. Edit its schedule instead.');if(p.id&&Object.keys(d.pills).some(s=>packAt(d,s)?.id===p.id&&(s<p.start||s>shift(p.start,p.count-1))))throw Error('Clear any entries the new schedule would leave outside scheduled pill days, then try again.');d.packs=[...d.packs.filter(x=>x.id!==p.id),{...p,name}].sort((a,b)=>b.start.localeCompare(a.start));}
export function dose(d,s,status,today){if(!validDate(s)||s>today)throw Error('Choose today or an earlier date.');if(status===null){delete d.pills[s];return;}if(!packDay(d,s)?.scheduled)throw Error('No pill is scheduled in this pack on that date.');if(status!=='taken'&&status!=='skipped')throw Error('Unknown pill status.');d.pills[s]=status}
export function insight(d,s){if(d.settings.mode==='pill')return {id:'pill-record',reason:'Pill tracking is selected.'};if(d.entries[s]?.symptoms?.includes('Cramps'))return {id:'cramps',reason:'You recorded cramps on this date.'};if(periodOn(d,s))return {id:'flow',reason:'You recorded bleeding on this date.'};if(cycle(d,s))return {id:'cycle-days',reason:'You’ve recorded a period start.'};return {id:'journal',reason:'No cycle history is needed to start a check-in.'}}
export function messageCards(d,today){return [{id:'period-support',title:'Period support',text:'Choose a guide about flow, products or comfort.',guides:['flow','products','comfort'],available:true},{id:'cycle-check',title:'Know your cycle',text:'Look at what you logged, with no diagnostic labels.',guides:['cycle-days','changes','questions'],available:true},{id:'pill-check',title:'Pill check-in',text:'Review your own record and find the right leaflet.',guides:['pill-record','combined','mini'],available:true},{id:'intimacy-check',title:'Sex and intimacy',text:'Open reliable resources privately, whenever you choose.',guides:['intimacy','fertility'],available:true}]}

export const dischargeColours=['Clear','White','Cream','Yellow','Green','Grey','Pink','Brown','Red','Other'];
export const dischargeTextures=['Watery','Thin','Creamy','Sticky','Stretchy','Thick','Clumpy','Other'];
export const sexCategories=['Protected','Unprotected','Vaginal','Oral','Anal','Other'];
export const dischargeOn=(data,day)=>data.discharges?.find(r=>r.start<=day&&day<=r.end);
export function dischargeRecord(data,row,today=dateKey()){
 const {id,start,end,colour,texture}=row;
 if(!id||!validDate(start)||start<'1900-01-01'||!validDate(end)||end<start||end>today)
  throw Error('Choose valid dates up to today, with the start first.');
 if(!dischargeColours.includes(colour)||!dischargeTextures.includes(texture))throw Error('Choose a colour and thickness.');
 const other=(data.discharges??[]).filter(item=>item.id!==id);
 if(other.some(item=>start<=item.end&&end>=item.start))throw Error('Edit the existing discharge entry for these dates.');
 data.discharges=[...other,{id,start,end,colour,texture}].sort((a,b)=>b.start.localeCompare(a.start));
}
