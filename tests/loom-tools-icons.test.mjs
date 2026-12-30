import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTools} from '../app/loom-tools.js';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={setProperty:(k,v)=>this.style[k]=v};this.dataset={};this.attrs={};this.textContent='';}
 setAttribute(key,val){this.attrs[key]=String(val)}
 append(...children){this.children.push(...children)}
 focus(){}
}
const signatures={meditate:'M12 17',night:'M19.9 15.4',play:'M8.3 7',water:'M12 3.7',dates:'M7 3.8',memories:'M3.9 8',home:'M2.8 11.2',pets:'M8.5 14.3',store:'M4.4 10.2',petals:'M12 8.8',settings:'M10 3.9'};
test('each visible Tools card has a distinct matching icon and keeps its action',()=>{
 globalThis.document={createElementNS:(_ns,tag)=>new Element(tag)};
 try{
  const node=(tag,text,cls)=>Object.assign(new Element(tag),{className:cls,textContent:text});
  const add=(el,...children)=>{el.append(...children);return el};
  const button=(text,fn,cls)=>Object.assign(node('button',text,cls),{activate:()=>fn({currentTarget:{focus(){}}})});
  const actions={settings:'Settings',book:'Book',shopping:'Shopping',wishlist:'Wishlist',dates:'Dates',memories:'Memories',night:'Night',play:'Games',meditate:'Meditation',water:'Water',nutrition:'Nutrition',home:'Home',petals:'Petals'};
  Object.assign(signatures,{book:'M6 3.6',shopping:'M3 10',wishlist:'M6.5 5.5',nutrition:'M9 14.9'});
  const keys=Object.values(actions);
  let previous;const record=[];
  const actionProps=Object.fromEntries(keys.map(key=>['open'+key,()=>record.push(key)]));
  for(const partner of [false,true]){
   const {root,stop}=mountTools({node,add,button,partner,...actionProps,
    openStore:()=>assert.fail('Store has been removed'),
    openBook:mode=>{assert.equal(mode,'shared');record.push('Book')},
    openDailyGames:()=>assert.fail("Daily Games is not a Tools action")});
   try{
    const groups=root.children[1].children;
    assert.deepEqual(groups.map(group=>group.children[0].textContent),['Together','Take a break','Daily care','Your garden']);
    const cards=[root.children[0].children[1],...groups.flatMap(group=>group.children[1].children)];
    assert.deepEqual(cards.map(card=>card.dataset.tool),Object.keys(actions));
    const cover=cards.find(c=>c.dataset.tool==='night').style['--night-cover'];
    assert.match(cover,/night-scene\/.+-wide.webp/);
    assert.notEqual(previous,cover);previous=cover;
    assert.equal(root.children[0].children.length,2);
    const unique=new Set();
    for(const [i,c] of cards.entries()){
     const art=c.children[0],svg=art.children[0];
     const geometry=svg.children.map(path=>path.attrs.d).join('|');
     assert.ok(geometry.startsWith(signatures[c.dataset.tool]),c.dataset.tool);
     assert.equal(svg.attrs.viewBox,'0 0 24 24');
     assert.equal(svg.attrs.stroke,'currentColor');
     assert.equal(art.attrs['aria-hidden'],'true');
     assert.ok(c.attrs['aria-label']);
     unique.add(geometry);
     c.activate();
     assert.equal(record.at(-1),keys[i]);
    }
    assert.equal(unique.size,cards.length);
   }finally{stop();}
  }
  const limited=mountTools({node,add,button,openNight:()=>{},openSettings:()=>{},openStore:()=>{}});
  try{
   const groups=limited.root.children[1].children;
   assert.deepEqual(groups.map(group=>group.children[0].textContent),['Take a break']);
   assert.deepEqual(groups[0].children[1].children.map(card=>card.dataset.tool),['night']);
  }finally{limited.stop()}
 }finally{delete globalThis.document;}
});
