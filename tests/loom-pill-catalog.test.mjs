import test from 'node:test';
import assert from 'node:assert/strict';
import {findPillLabels,pillLabel,suggestPillLabel,pillCatalog} from '../app/loom-pill-catalog.js';
import {blank,shift,normalizeProfile} from '../app/model.js';
import {parseBackup} from '../app/backup.js';
import {estimatedOvulation} from '../app/ovulation-estimate.js';

test('matches supported labels, does not silently equate lookalikes, and keeps source provenance',()=>{
 assert.equal(findPillLabels('YAZ')[0].id,'yaz-us');
 assert.equal(findPillLabels('Yasmin')[0].id,'yasmin-us');
 assert.notEqual(findPillLabels('YAZ')[0].ingredients,findPillLabels('Yasmin')[0].ingredients);
 assert.deepEqual(findPillLabels('Yaz Plus'),[]);
 assert.equal(findPillLabels('Prometrium').length,2);
 assert.equal(findPillLabels('desogestrel')[0].name,'Cerazette');
 assert.equal(new Set(pillCatalog.map(x=>x.id)).size,pillCatalog.length);
 for(const p of pillCatalog)assert.ok(['dailymed.nlm.nih.gov','www.medicines.org.uk'].includes(new URL(p.source).hostname));
 assert.equal(pillLabel('__proto__'),null);
});
test('local AI can suggest only existing IDs; it cannot invent drug information or auto-download',async()=>{
 let created=0,destroyed=0;
 const model=(result,state='available')=>({availability:async()=>state,create:async()=>{
  created++;
  return {prompt:async()=>result,destroy:()=>{destroyed++}};
 }});
 assert.equal((await suggestPillLabel('yaaz',model('yaz-us')))?.name,'Yaz');
 assert.equal(await suggestPillLabel('random',model('Yaz contains 100mg')),null);
 assert.equal(await suggestPillLabel('random',model('NONE')),null);
 assert.equal(await suggestPillLabel('yaz',model('yasmin-us')),null);
 assert.equal(await suggestPillLabel('random',model('yaz-us','downloadable')),null);
 assert.equal(await suggestPillLabel('Yaz Plus',model('yaz-us')),null);
 assert.equal(await suggestPillLabel('random',model('yaz-us')),null);
 assert.equal(created,4);assert.equal(destroyed,4);
});
test('confirmed choices survive a backup and pause estimates without writing a schedule or symptoms',()=>{
 const d=blank(),today='2026-12-11';
 d.periods=[98,70,42,14].map(n=>({id:'p'+n,kind:'period',start:shift(today,-n),end:shift(today,-n+3),ongoing:false}));
 assert.ok(estimatedOvulation(d,today));
 d.settings.profile=normalizeProfile({pillTracking:true,pillProduct:'yaz-us'});
 const restored=parseBackup(JSON.stringify(d));
 assert.equal(restored.settings.profile.pillProduct,'yaz-us');
 assert.equal(estimatedOvulation(restored,today),null);
 assert.deepEqual(restored.packs,[]);assert.deepEqual(restored.entries,{});
 assert.throws(()=>parseBackup(JSON.stringify({...d,settings:{...d.settings,profile:{...d.settings.profile,pillProduct:'not-in-catalog'}}})));
});
