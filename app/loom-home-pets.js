import {floralIcon,backArrow} from './floral-icons.js';
import {mountLoomHome} from './loom-home.js';
import {mountStreakPets} from './loom-streak-pets.js';

const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const btn=(text,onclick,cls='quiet')=>Object.assign(el('button',text,cls),{type:'button',onclick});
const tabs=[['habitat','Habitat','tool-home'],['pets','Pets','tool-pets'],['decor','Decor','tool-preferences']];

export function mountHomePets({role,read,remote,readOnly,onBack,initial='habitat'}){
 const root=el('section','','loom-home-pets');
 const body=el('div','','loom-nest-body');
 const header=el('header','','loom-nest-head'),streak=el('span','','loom-nest-streak');
 const goBack=()=>{if(!back())onBack()};
 const arrow=backArrow(btn,goBack,'Back','loom-nest-back');
 header.append(arrow,el('span','Home & Pets','loom-nest-title'),streak);
 const intro=el('div','','loom-nest-intro'),kicker=el('p','','eyebrow'),heading=el('h1');
 heading.tabIndex=-1;intro.append(kicker,heading,el('p','A little place for everyone.','loom-nest-subhead'));
 const nav=el('nav','','loom-nest-nav');nav.setAttribute('aria-label','Home and Pets views');
 const home=mountLoomHome({role,read,readOnly,onStreak:days=>{streak.textContent=days===null?'Best streak':days+' day'+(days===1?'':'s');streak.title='Best Petals Streak'},
  openDecor:()=>show('decor'),openPet:id=>show('pets',{id}),openPets:()=>show('pets')});
 let petView=null,view='';
 for(const [key,label,icon] of tabs){
  const link=btn('',()=>show(key));link.dataset.nestTab=key;
  link.append(floralIcon(icon),el('span',label));nav.append(link);
 }
 body.append(intro,home.root);root.append(header,body,nav);
 function show(key,{id=null,focus=true}={}){
  if(view===key&&!id)return;
  const change=view!==key;
  view=key;root.dataset.nestView=key;
  for(const tab of nav.children)tab.setAttribute('aria-current',tab.dataset.nestTab===key?'page':'false');
  kicker.textContent={habitat:'Your little habitat',pets:'Your companions',decor:'Make it yours'}[key];
  heading.textContent={habitat:'The Nest',pets:'Pets',decor:'Decorate Home'}[key];
  home.root.hidden=key==='pets';
  if(key==='pets'){
   petView??=mountStreakPets({role,read,readOnly,remote,openHabitat:()=>{show('habitat');home.showScene('garden')}});
   if(!petView.root.isConnected&&!body.contains(petView.root))body.append(petView.root);
   petView.root.hidden=false;
   if(id){petView.selectPet(id);focus=false}
  }else{
   if(petView)petView.root.hidden=true;
   home.setEditing(key==='decor');home.draw();
  }
  if(change){body.scrollTop=0;if(focus)heading.focus({preventScroll:true})}
 }
 function back(){
  if(view==='pets'&&petView?.back()||view==='decor'&&home.back())return true;
  if(view!=='habitat'){show('habitat');return true}
  return false;
 }
 show(initial,{focus:false});
 return {root,back,stop(){home.stop();petView?.stop()}};
}

export function homePetsHistory(onReturn){
 const token=crypto.randomUUID();let active=true,leaving=false;
 try{window.history.pushState({...window.history.state,loomNest:token},'')}catch{}
 function cleanup(){active=false;window.removeEventListener('popstate',onPop)}
 function finish(){cleanup();onReturn()}
 function onPop(){if(active&&window.history.state?.loomNest!==token)finish()}
 window.addEventListener('popstate',onPop);
 return {exit(){
  if(!active||leaving)return;
  if(window.history.state?.loomNest===token){leaving=true;window.history.back()}else finish();
 },stop(){
  if(!active)return;
  const wasCurrent=window.history.state?.loomNest===token;
  cleanup();
  if(wasCurrent){const state={...window.history.state};delete state.loomNest;window.history.replaceState(state,'')}
 }};
}
