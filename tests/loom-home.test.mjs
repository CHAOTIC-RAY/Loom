import test from 'node:test';
import assert from 'node:assert/strict';
import {homeThings,finishes,readHome,setHomeEarned,snapPoint,addHomeThing,moveHomeThing,removeHomeThing,updateFinish,updateTint,homeFinish,waterHomeThing,homeKey,MAX_PROPS} from '../app/loom-home-model.js';
import {shift} from '../app/model.js';

const day='2026-12-12';
const checked=count=>Array.from({length:count},(_,i)=>shift(day,i+1-count));
test('house and garden start furnished, with 24 decor choices across both',()=>{
 const s=readHome(null);assert.equal(s.house.length,4);assert.equal(s.garden.length,4);
 assert.equal(Object.keys(homeThings).length,24);
 assert.equal(s.residents,null);
 assert.notEqual(homeKey('owner'),homeKey('partner'));
 for(const options of Object.values(finishes))assert.ok(Object.values(options).some(option=>option.days===0));
});
test('the best earned Petals streak unlocks decor and finishes and does not reset later',()=>{
 const s=readHome(null);assert.equal(addHomeThing(s,'garden','pond',109,172,'pond-1'),s);
 assert.equal(updateFinish(s,'floor','sage'),s);
 assert.equal(updateTint(s,'wall','#889977'),s);
 const best=setHomeEarned(s,checked(7),day);
 assert.equal(best.best,7);
 const changed=addHomeThing(best,'garden','pond',103,174,'pond-1');
 const decorated=updateTint(updateFinish(changed,'floor','sage'),'floor','#abcdef');
 assert.equal(homeFinish(decorated,'floor').color,'#abcdef');
 const restored=setHomeEarned(decorated,[],shift(day,3));
 assert.equal(restored.best,7);assert.ok(restored.garden.some(obj=>obj.id==='pond-1'));
 assert.equal(homeFinish(restored,'floor').color,'#abcdef');
 assert.equal(homeFinish(updateFinish(restored,'floor','honey'),'floor').color,'#e7b591');
});
test('objects cannot leave their scene, duplicate IDs or bypass the decor cap',()=>{
 let s=readHome(null);assert.deepEqual(snapPoint('house',-999,500),{x:78,y:296});
 assert.equal(snapPoint('house',Infinity,50),null);
 assert.equal(addHomeThing(s,'garden','sofa',100,200,'bad'),s);
 let placed=addHomeThing(s,'house','fern',560,180,'fern-4');
 assert.deepEqual(placed.house.at(-1),{id:'fern-4',kind:'fern',x:522,y:180});
 assert.equal(addHomeThing(placed,'house','fern',300,180,'fern-4'),placed);
 placed=moveHomeThing(placed,'house','fern-4',7,28);
 assert.deepEqual(placed.house.at(-1),{id:'fern-4',kind:'fern',x:78,y:153});
 const wet=waterHomeThing(placed,'house','fern-4');
 assert.equal(readHome(wet).house.at(-1).wet,true);
 assert.equal(removeHomeThing(wet,'house','fern-4').house.some(v=>v.wet),false);
 for(let i=1;i<=MAX_PROPS+1;i++)s=addHomeThing(s,'house','sofa',310,205,'extra-'+i);
 assert.equal(s.house.length,MAX_PROPS);
});
test('saved state is bounded and rejects malformed locked finishes, props and resident IDs',()=>{
 const s=readHome({best:-20,look:{floor:'cherry',wall:'__proto__'},paint:{wall:'#123456'},garden:[{kind:'chair',id:'wrong',x:201,y:212},{kind:'fountain',id:'locked',x:455,y:185}],residents:['pia','bad value','ember','pia'],widgetScene:'javascript:alert(1)'});
 assert.equal(s.best,0);assert.equal(s.look.floor,'honey');assert.deepEqual(s.paint,{});
 assert.deepEqual(s.garden,[]);assert.deepEqual(s.residents,['pia','ember']);assert.equal(s.widgetScene,'house');
});
import {petPixelSprite,TILE} from '../app/loom-home-pet-sprites.js';
import {pets} from '../app/loom-streak-pets-model.js';
test('every species has a distinct outlined pixel sprite; every custom look keeps its own palette or silhouette',()=>{
 const signature=s=>JSON.stringify([...s.pixels])+s.palette.join('');
 const ids=new Set();
 let choices=0;
 for(const {id,looks} of pets){
  const s=petPixelSprite({id});
  assert.equal(s.width,TILE);assert.equal(s.height,TILE);
  assert.ok([...s.pixels].filter(p=>p>=0).length>=90,id);
  assert.ok(s.pixels.includes(-1)&&s.pixels.includes(5),id);
  ids.add(signature(s));
  const seen=new Set([signature(s)]);
  for(const look of looks){
   const customized=petPixelSprite({id,look});
   assert.equal(customized.width,TILE);
   assert.ok(!seen.has(signature(customized)),id+' '+look);
   seen.add(signature(customized));choices++;
  }
 }
 assert.equal(ids.size,20);
 assert.equal(choices,18);
 assert.equal(petPixelSprite({id:'__proto__'}),null);
});
