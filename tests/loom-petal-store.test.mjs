import test from 'node:test';
import assert from 'node:assert/strict';
import {dateKey,shift} from '../app/model.js';
import {petalRewardPages,petalRewardPreview} from '../app/loom-petal-reward-pages.js';
import {earnPetalRewards,equipPetalReward,petalRewardsKey,readPetalRewards,savePetalCosmetic,clearPetalRewards} from '../app/loom-petal-rewards.js';
import {applyPetalCosmetics,mountPetalStore,syncPetalStoreRewards} from '../app/loom-petal-store.js';
import {mountQuietGames} from '../app/loom-quiet-games.js';
const memory=()=>{
 const entries=new Map();
 return {getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
};
test('Petal milestones count the personal best and rewards survive a reset',()=>{
 const initial=earnPetalRewards(null,0);
 assert.deepEqual(initial,{unlocked:[],equipped:null});
 const streak=earnPetalRewards(initial,7);
 assert.deepEqual(streak.unlocked,['silk-bow','moonlit-bloom']);
 assert.deepEqual(earnPetalRewards(streak,0),streak);
 assert.equal(earnPetalRewards(streak,14).unlocked.length,3);
 assert.equal(earnPetalRewards(streak,21).unlocked.length,4);
 assert.throws(()=>equipPetalReward(streak,'stardust'),/locked/);
 assert.throws(()=>equipPetalReward(streak,'moonlit-bloom'),/locked/);
 assert.equal(equipPetalReward(equipPetalReward(streak,'silk-bow'),null).equipped,null);
});
test('Earned/equipped rewards persist, exclude invalid IDs and clear on reset',()=>{
 const storage=memory();
 storage.setItem(petalRewardsKey,JSON.stringify({unlocked:['bad'],equipped:'bad'}));
 assert.deepEqual(readPetalRewards(undefined,{storage}),{unlocked:[],equipped:null});
 const state=readPetalRewards(21,{storage});assert.equal(state.unlocked.length,4);
 savePetalCosmetic('stardust',{storage});
 assert.equal(readPetalRewards(1,{storage}).equipped,'stardust');
 clearPetalRewards(storage);
 assert.equal(readPetalRewards(undefined,{storage}).unlocked.length,0);
});
test('Rewards have three independently colorable, stable line drawings',()=>{
 assert.equal(new Set(petalRewardPages.map(p=>p.id)).size,3);
 assert.equal(petalRewardPages.filter(p=>p.unlock==='secret-garden').length,2);
 for(const page of petalRewardPages){
  assert.ok(page.vector);assert.ok(page.regions.length>=20);
  assert.equal(new Set(page.regions.map(x=>x.label)).size,page.regions.length);
  assert.ok(page.regions.every(({d})=>/^M[^<>]+Z$/.test(d)));
  assert.ok(petalRewardPreview(page.unlock).startsWith('data:image/svg+xml,'));
 }
});
class Elem{
 constructor(tag,text,cls){this.tag=tag;this.textContent=text||'';this.className=cls||'';this.children=[];this.dataset={};this.attrib={};this.handlers={};this.isConnected=true;this.style={setProperty(){}}}
 append(...elements){this.children.push(...elements)}
 prepend(...elements){this.children.unshift(...elements)}
 replaceChildren(...elements){this.children=elements}
 setAttribute(k,v){this.attrib[k]=String(v)}
 getAttribute(k){return this.attrib[k]}
 addEventListener(event,fn){(this.handlers[event]??=[]).push(fn)}
 focus(){document.activeElement=this}
 send(event,data={}){for(const fn of this.handlers[event]??[])fn(data)}
 set innerHTML(markup){this.children=Array.from(markup.matchAll(/<(?:path|ellipse|circle)\b/g),()=>new Elem('path'))}
 get firstChild(){return this.children[0]}
}
const node=(...args)=>new Elem(...args);
const add=(e,...children)=>{e.append(...children.filter(Boolean));return e};
const button=(text,cb,cls)=>{const e=node('button',text,cls);e.addEventListener('click',cb);return e};
const find=(root,pred)=>[...(pred(root)?[root]:[]),...root.children.flatMap(c=>find(c,pred))];
test('Store equips a real outfit, switches off in discreet mode and opens the earned page',async()=>{
 const old=globalThis.localStorage,oldDoc=globalThis.document,storage=memory();
 globalThis.localStorage=storage;
 globalThis.document={createElementNS:(_,tag)=>node(tag),documentElement:node('html')};
 const days=Array.from({length:7},(_,i)=>shift(dateKey(),i-7));
 const seen=[];
 try{
  const view=mountPetalStore({node,add,button,primary:button,settings:{},read:async()=>days,openColoring:id=>seen.push(id)});
  await Promise.resolve();
  const label=(text)=>find(view,e=>e.getAttribute('aria-label')===text)[0];
  assert.ok(label('Equip Silk bow'));
  assert.equal(label('Equip Stardust'),undefined);
  label('Equip Silk bow').send('click');
  assert.equal(document.documentElement.dataset.petalCosmetic,'silk-bow');
  label('Open Moonlit Bloom in coloring').send('click');
  assert.deepEqual(seen,['reward-moonlit-bloom']);
  applyPetalCosmetics({discreet:true});
  assert.equal(document.documentElement.dataset.petalCosmetic,undefined);
  applyPetalCosmetics({});
  assert.equal(document.documentElement.dataset.petalCosmetic,'silk-bow');
  label('Remove Silk bow').send('click');
  assert.equal(document.documentElement.dataset.petalCosmetic,undefined);
  assert.deepEqual(syncPetalStoreRewards([]).unlocked,['silk-bow','moonlit-bloom']);
 }finally{globalThis.localStorage=old;globalThis.document=oldDoc}
});
test('Coloring paths cannot open locked pages and earned ones use the standard editor',()=>{
 const old=globalThis.localStorage,oldDoc=globalThis.document;
 globalThis.localStorage=memory();globalThis.document={createElementNS:(_,tag)=>node(tag)};
 try{
  const locked=mountQuietGames({node,add,button,openColoring:'reward-moonlit-bloom'});
  const has=(root,key,value)=>find(root,e=>e.dataset[key]===value).length>0;
  assert.equal(has(locked.root,'colorCategory','petal-rewards'),false);
  assert.equal(find(locked.root,e=>e.getAttribute('data-region')!==undefined).length,0);
  const rewards=earnPetalRewards(null,7);
  const game=mountQuietGames({node,add,button,openColoring:'reward-moonlit-bloom',petalRewards:rewards});
  const regions=find(game.root,e=>e.getAttribute('data-region')!==undefined);
  assert.equal(regions.length,petalRewardPages[0].regions.length);
  regions[0].send('keydown',{key:'Enter',preventDefault(){}});
  assert.notEqual(regions[0].getAttribute('fill'),'#fff7ee');
  assert.equal(game.back(),true);
  assert.ok(has(game.root,'colorPage','reward-moonlit-bloom'));
  assert.equal(has(game.root,'colorPage','reward-garden-gate'),false);
 }finally{globalThis.localStorage=old;globalThis.document=oldDoc}
});
