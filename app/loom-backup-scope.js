import { parseBackup } from './backup.js';
import { blank } from './model.js';

export const backupCategories = Object.freeze([
  { id:'mood', label:'Mood', fields:['mood'] },
  { id:'cycle', label:'Cycle (period dates and flow)', fields:['flow'] },
  { id:'discharge', label:'Discharge dates, colour and thickness', fields:[] },
  { id:'energy', label:'Energy', fields:['energy'] },
  { id:'symptoms', label:'Symptoms', fields:['symptoms'] },
  { id:'journal', label:'Journal notes', fields:['notes'] },
  { id:'desire', label:'Desire logs', fields:['desire'] },
  { id:'pills', label:'Pill schedules and logs', fields:[] },
  { id:'settings', label:'App settings, Loom memory and saved guides', fields:[] },
].map(x=>Object.freeze({...x,fields:Object.freeze(x.fields)})));
export const defaultBackupScope = Object.freeze(['mood','cycle']);
const selectiveFormat = 'loom-selective-journal-v1';
const invalid = () => {throw Error('Invalid Loom backup: backup categories. No records were changed.');};
const parseJournal = value => parseBackup(JSON.stringify(value));
const fieldsFor = scope => backupCategories.filter(x=>scope.includes(x.id)).flatMap(x=>x.fields);
export function validateBackupScope(scope){
  if (!Array.isArray(scope)||!scope.length||new Set(scope).size!==scope.length||
      scope.some(x=>!backupCategories.some(category=>category.id===x))) invalid();
  return backupCategories.map(x=>x.id).filter(x=>scope.includes(x));
}
export function scopeOfBackup(value){
  return value?.format===selectiveFormat ? validateBackupScope(value.categories) : undefined;
}

export function selectCloudBackup(journal, scope){
  const checked=parseJournal(journal);
  if(scope===undefined)return checked;
  const categories=validateBackupScope(scope),fields=fieldsFor(categories);
  const subset=blank();
  if(categories.includes('cycle'))subset.periods=checked.periods;
  if(categories.includes('discharge'))subset.discharges=checked.discharges;
  if(categories.includes('pills')){
    subset.pills=checked.pills;
    subset.packs=checked.packs;
  }
  if(categories.includes('settings')){
    for(const key of ['bookmarks','readMessages','goals'])subset[key]=checked[key];
    // Cycle restart is a cycle event, not a device setting.
    const {cycleRestartAfter,...settings}=checked.settings;
    subset.settings=settings;
  }
  if(categories.includes('cycle')&&checked.settings.cycleRestartAfter)subset.settings.cycleRestartAfter=checked.settings.cycleRestartAfter;
  for(const [date,entry] of Object.entries(checked.entries)){
    const values=Object.fromEntries(fields.filter(key=>Object.hasOwn(entry,key)).map(key=>[key,entry[key]]));
    if(Object.keys(values).length)subset.entries[date]=values;
  }
  return {format:selectiveFormat,categories,journal:subset};
}
export function parseCloudJournal(value){
  if(value?.format!==selectiveFormat)return parseJournal(value);
  if(Object.keys(value).length!==3||!Object.hasOwn(value,'journal')||!Object.hasOwn(value,'categories'))invalid();
  return selectCloudBackup(value.journal,validateBackupScope(value.categories));
}

export function applyCloudJournal(current, value){
  const backup=parseCloudJournal(value),scope=scopeOfBackup(backup);
  if(scope===undefined)return backup;
  const local=parseJournal(current), incoming=backup.journal, fields=fieldsFor(scope);
  for(const [date,entry] of Object.entries(local.entries)){
    for(const key of fields)delete entry[key];
    if(!Object.keys(entry).length)delete local.entries[date];
  }
  for(const [date,entry] of Object.entries(incoming.entries))local.entries[date]={...local.entries[date],...entry};
  if(scope.includes('cycle')){
    local.periods=incoming.periods;
    delete local.settings.cycleRestartAfter;
    if(incoming.settings.cycleRestartAfter)local.settings.cycleRestartAfter=incoming.settings.cycleRestartAfter;
  }
  if(scope.includes('discharge'))local.discharges=incoming.discharges;
  if(scope.includes('pills')){
    local.pills=incoming.pills;
    local.packs=incoming.packs;
  }
  if(scope.includes('settings')){
    for(const key of ['bookmarks','readMessages','goals'])local[key]=incoming[key];
    const {cycleRestartAfter,...settings}=incoming.settings;
    const restart=local.settings.cycleRestartAfter;
    local.settings=settings;
    if(restart)local.settings.cycleRestartAfter=restart;
  }
  return parseJournal(local);
}
