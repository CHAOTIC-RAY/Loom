import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTools} from '../app/loom-tools.js';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';}
 setAttribute(key,val){this.attrs[key]=String(val)}
 append(...children){this.children.push(...children)}
 focus(){}
}
const signatures={meditate:'M12 17',night:'M19.9 15.4',play:'M8.3 7',nutrition:'M4 12h16',dates:'M7 3.8',memories:'M3.9 8',home:'M2.8 11.2',pets:'M8.5 14.3',store:'M4.4 10.2',petals:'M12 8.8',settings:'M10 3.9'};
test('each visible Tools card has a distinct matching icon and keeps its action',()=>{
 globalThis.document={createElementNS:(_ns,tag)=>new Element(tag)};
 try{
  const node=(tag,text,cls)=>Object.assign(new Element(tag),{className:cls,textContent:text});
  const add=(el,...children)=>{el.append(...children);return el};
  const button=(text,fn,cls)=>Object.assign(node('button',text,cls),{activate:()=>fn({currentTarget:{focus(){}}})});
  const keys=['Meditation','Night','Games','Nutrition','Dates','Memories','Home','Pets','Store','Petals','Settings'];
  const record=[];
  const actionProps=Object.fromEntries(keys.map(key=>['open'+key,()=>record.push(key)]));
  for(const partner of [false,true]){
   const {root,stop}=mountTools({node,add,button,partner,...actionProps,openDailyGames:()=>assert.fail("Daily Games is not a Tools action")});
   try{
    const cards=root.children[1].children;
    assert.equal(cards.length,11);
    assert.ok(cards.every(card=>card.dataset.tool!=='daily'));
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
 }finally{delete globalThis.document;}
});
