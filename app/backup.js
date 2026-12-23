import {blank,flows,dischargeColours,dischargeTextures,validDate,profileGoals,profileContexts,desireLevels,memoryTopics,normalizeMemory} from './model.js';

import {normalizePillLabel} from './loom-pill-catalog.js';

export const maxBackupBytes=16*1024*1024;
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const ensure=(ok,where)=>{if(!ok)throw Error('Invalid Loom backup: '+where+'. No records were changed.')};
const arr=(v,max)=>Array.isArray(v)&&v.length<=max;
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const shape=(v,ks)=>record(v)&&Object.keys(v).every(k=>ks.includes(k));
const date=v=>validDate(v)&&v>='1900-01-01'&&v<='9998-12-31';
const url=v=>{try{return str(v,2048)&&new URL(v).protocol==='https:'}catch{return false}};

const uniqueOptions=(v,options)=>arr(v,options.length)&&v.every(x=>options.includes(x))&&new Set(v).size===v.length;
const validProfile=v=>v==null||(shape(v,['goals','pillTracking','context','checkinStyle','completed','pillProduct'])&&uniqueOptions(v.goals,profileGoals)&&
 (v.pillTracking===null||typeof v.pillTracking==='boolean')&&uniqueOptions(v.context,profileContexts)&&(v.checkinStyle===undefined||v.checkinStyle===null||['brief','reflective'].includes(v.checkinStyle))&&(v.completed===undefined||typeof v.completed==='boolean')&&(v.pillProduct===undefined||normalizePillLabel(v.pillProduct)!==null));

export function parseBackup(text){
 ensure(typeof text==='string'&&text.length<=maxBackupBytes,'file exceeds 16 MB');
 let raw;try{raw=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('This file is not valid JSON. No records were changed.')}
 ensure(shape(raw,Object.keys(blank()))&&raw.version===1,'unsupported format or version');
 const {periods,entries,pills,packs,bookmarks,readMessages,goals,settings}=raw;
 const rows=Object.entries;
 ensure(arr(periods,25000)&&periods.every(p=>shape(p,['id','start','end','kind','ongoing','flow'])&&str(p.id,128)&&p.id&&date(p.start)&&date(p.end)&&p.start<=p.end&&['period','bleeding'].includes(p.kind)&&(p.flow===undefined||p.kind==='period'&&flows.includes(p.flow))&&(p.ongoing===undefined||typeof p.ongoing==='boolean')),'period dates');
 if(raw.discharges===undefined)raw.discharges=[];
 ensure(arr(raw.discharges,25000)&&raw.discharges.every(r=>shape(r,['id','start','end','colour','texture'])&&str(r.id,128)&&r.id&&date(r.start)&&date(r.end)&&r.start<=r.end&&dischargeColours.includes(r.colour)&&dischargeTextures.includes(r.texture)),'discharge dates');
 ensure(record(entries)&&Object.keys(entries).length<=100000&&rows(entries).every(([d,e])=>date(d)&&shape(e,['mood','flow','energy','symptoms','notes','desire'])&&['mood','flow','energy'].every(k=>e[k]===undefined||str(e[k],80))&&(e.desire===undefined||desireLevels.includes(e.desire))&&(e.notes===undefined||str(e.notes,1800))&&(e.symptoms===undefined||arr(e.symptoms,40)&&e.symptoms.every(v=>str(v,80)))),'check-ins');
 ensure(record(pills)&&Object.keys(pills).length<=100000&&rows(pills).every(([d,s])=>date(d)&&['taken','skipped'].includes(s)),'pill entries');
 ensure(arr(packs,25000)&&packs.every(p=>shape(p,['id','name','start','count','breakDays','leaflet','cycleHormonal'])&&str(p.id,128)&&p.id&&str(p.name,250)&&p.name.trim()&&date(p.start)&&Number.isInteger(p.count)&&p.count>=1&&p.count<=120&&Number.isInteger(p.breakDays)&&p.breakDays>=0&&p.breakDays<=30&&(p.cycleHormonal===undefined||p.cycleHormonal===true)&&(p.leaflet===undefined||p.leaflet===''||url(p.leaflet))),'pill packs');
 for(const [name,values] of Object.entries({bookmarks,readMessages,goals}))ensure(arr(values,1000)&&values.every(v=>str(v,180)),name);
 ensure(shape(settings,['reduced','reminder','mode','rtl','demo','discreet','theme','autoCheck','profile','memory','cycleRestartAfter'])&&['reduced','rtl','demo','discreet','autoCheck'].every(k=>settings[k]===undefined||typeof settings[k]==='boolean')&&(settings.theme===undefined||['system','light','dark'].includes(settings.theme))&&(settings.mode===undefined||['pill','cycle'].includes(settings.mode))&&(settings.cycleRestartAfter===undefined||date(settings.cycleRestartAfter))&&(settings.reminder==null||typeof settings.reminder==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.reminder)),'settings');
 ensure(validProfile(settings.profile),'personalization preferences');
 const m=settings.memory;
 ensure(m===undefined||(shape(m,['name','notes','topics'])&&str(m.name,28)&&str(m.notes,600)&&uniqueOptions(m.topics,memoryTopics)),'Loom memory');
 ensure(!settings.demo,'sample journals cannot replace a real journal');
 return {...raw,settings:{...blank().settings,...settings,memory:normalizeMemory(m),demo:false}};
}
export const backupSummary=d=>[
 [d.periods.length,'bleeding record'],[d.discharges?.length||0,'discharge record'],[Object.keys(d.entries).length,'check-in'],[Object.keys(d.pills).length,'pill entry'],[d.packs.length,'pill pack'],
].map(([n,label])=>n+' '+(n===1?label:label==='pill entry'?'pill entries':label+'s')).join(' · ');
