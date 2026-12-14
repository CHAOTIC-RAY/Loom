import {W,H,homeKey,homeThings,homeZones,homeFinishes,finishLabels,finishes,readHome,setHomeEarned,updateFinish,updateTint,homeFinish,addHomeThing,moveHomeThing,removeHomeThing,waterHomeThing,isPlant,snapPoint} from './loom-home-model.js';
import {paintHome,homeObjectIcon} from './loom-home-paint.js';
import {loadHomeResidents,homeResidentPixels} from './loom-home-resident-pixels.js';
import {collectionState,petsById,petStages,coatNames} from './loom-streak-pets-model.js';

const get=(key,store=globalThis.localStorage)=>{try{return JSON.parse(store.getItem(key))}catch{return null}};
const write=(key,value,store=globalThis.localStorage)=>{try{store.setItem(key,JSON.stringify(value));return true}catch{return false}};
const load=role=>readHome(get(homeKey(role)));
const owned=role=>collectionState(get('loom-streak-pets:v1:'+role)?.collection).owned;
const baseCharacters=[
 {id:'pia',name:'Pia',src:'./assets/home-residents/pia.png',pixelArt:true,tint:'#c986a2'},
 {id:'ember',name:'Ember',src:'./assets/home-residents/ember.png',pixelArt:true,tint:'#a95c67'}
];
const choices=role=>[...baseCharacters,...owned(role).map(pet=>({
 id:pet.id,name:pet.name,pet,tint:petsById[pet.id].tint
}))];
const selectedActors=(role,state)=>choices(role).filter(actor=>state.residents===null||state.residents.includes(actor.id)).slice(0,8);
const make=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const push=(n,...child)=>{n.append(...child.filter(Boolean));return n};
const button=(caption,fn,cls='quiet')=>Object.assign(make('button',caption,cls),{type:'button',onclick:fn});
const canvas=()=>Object.assign(make('canvas'),{width:W,height:H});
const selected=(n,val)=>{n.setAttribute('aria-pressed',String(val));return n};
const houseZone=(scene,i)=>{const z=homeZones[scene],j=i%7;return snapPoint(scene,z.minX+90+j*(z.maxX-z.minX-180)/6,z.minY+45+(i%3)*31);};
const native=()=>globalThis.LoomAndroid;
const measure=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reduced==='true';
const snapshotEpoch=new Map(),widgetQueue=new Map();
export function stopHomeWidgetRefresh(role){
 clearTimeout(widgetQueue.get(role));widgetQueue.delete(role);
 snapshotEpoch.set(role,(snapshotEpoch.get(role)||0)+1);
}
export async function refreshHomeWidget(role){
 const bridge=native();if(typeof bridge?.setHomeWidgetScene!=='function')return false;
 const epoch=(snapshotEpoch.get(role)||0)+1;snapshotEpoch.set(role,epoch);
 const state=load(role);
 try{
  const actors=await loadHomeResidents(selectedActors(role,state));
  if(snapshotEpoch.get(role)!==epoch)return false;
  const image=canvas();
  paintHome(image.getContext('2d'),state,state.widgetScene,actors,{widget:true});
  let jpeg=image.toDataURL('image/jpeg',.87);
  if(jpeg.length>180000)jpeg=image.toDataURL('image/jpeg',.69);
  return jpeg.length<=180000&&bridge.setHomeWidgetScene(jpeg)===true;
 }catch{return false}
}
export function queueHomeWidgetRefresh(role){
 if(typeof native()?.setHomeWidgetScene!=='function')return;
 stopHomeWidgetRefresh(role);
 widgetQueue.set(role,setTimeout(()=>{widgetQueue.delete(role);void refreshHomeWidget(role)},225));
}
let widgetIdentity='';
export function reconcileHomeWidget(role,allowed,{force=false}={}){
 const host=native();
 if(typeof host?.setHomeWidgetScene!=='function')return;
 const identity=role+':'+Boolean(allowed);
 if(!force&&identity===widgetIdentity)return;
 widgetIdentity=identity;
 stopHomeWidgetRefresh(role==='owner'?'partner':'owner');
 if(allowed)queueHomeWidgetRefresh(role);
 else{stopHomeWidgetRefresh(role);try{host.setHomeWidgetScene('')}catch{}}
}
export function clearLocalHome(role){
 try{
  stopHomeWidgetRefresh(role);
  localStorage.removeItem(homeKey(role));
  if(native()?.setHomeWidgetScene)native().setHomeWidgetScene('');
  return true;
 }catch{return false}
}
export function mountLoomHome({read,role,readOnly=false,openPet,openPets,openDecor,onStreak}){
 let state=readOnly?readHome(null):load(role),actors=[],loaded=false,closed=false,renderId=0;
 let scene=state.widgetScene,mode='Decor',editing=false,pending='',focusId='',drag=null,stamp=0;
 const history=[],scrollOffsets=new Map();
 const root=make('section','','loom-home');
 const view=canvas();view.className='loom-home-board';view.setAttribute('role','img');
 const overlay=make('span','','loom-home-board-tag'),wrap=push(make('div','','loom-home-board-wrap'),view,overlay);
 const decorate=button('Decorate',openDecor,'loom-home-decorate');wrap.append(decorate);
 const labels=make('div','','loom-home-switch');labels.setAttribute('aria-label','Choose a scene');
 const house=button('Room',()=>changeScene('house')),garden=button('Garden',()=>changeScene('garden'));
 labels.append(house,garden);
 const library=make('div','','loom-home-libraries'),tray=make('div','','loom-home-tray');
 const tip=make('p','','loom-home-hint');
 const status=make('p','','loom-home-status');status.setAttribute('role','status');
 const undo=button('Undo',undoEdit,'quiet loom-home-undo');undo.setAttribute('aria-label','Undo last Home edit');
 const residentsPreview=make('section','','loom-nest-residents');
 const cats=[['Decor','Furniture'],['Style','Finishes'],['Residents','Residents']];
 for(const [key,name] of cats){
  const tab=button(name,()=>{mode=key;pending='';focusId='';update();},'loom-home-tab');
  tab.dataset.homePanel=key;library.append(tab);
 }
 wrap.append(labels);library.append(undo);
 root.append(wrap,tip,residentsPreview,library,tray,status);
 function currentProp(){return state[scene]?.find(item=>item.id===focusId)}
 function say(value){status.textContent=value}
 function save(next,notice='Home saved.',remember=true){
  if(next===state||readOnly)return false;
  if(!write(homeKey(role),next)){say('Could not save Home on this device.');return false}
  if(remember){history.push(state);if(history.length>30)history.shift()}
  state=next;say(notice);queueHomeWidgetRefresh(role);update();return true;
 }
 function undoEdit(){
  const previous=history.pop();if(!previous)return;
  focusId='';pending='';
  // Do not undo rewards earned while open, nor the last scene viewed.
  if(!save({...previous,best:Math.max(previous.best,state.best),widgetScene:state.widgetScene},'Last edit undone.',false))history.push(previous);
 }
 function changeScene(to){
  if(scene===to)return;scene=to;pending='';focusId='';drag=null;
  if(!save({...state,widgetScene:to},'',false))update();
 }
 function update(rebuild=true){
  if(closed)return;
  selected(house,scene==='house');selected(garden,scene==='garden');
  decorate.hidden=editing||readOnly;view.classList.toggle('is-editing',editing);
  for(const b of library.querySelectorAll('[data-home-panel]'))selected(b,b.dataset.homePanel===mode);
  undo.disabled=!history.length||readOnly;
  onStreak?.(loaded?state.best:null);
  const p=currentProp();
  overlay.textContent=scene==='house'?'Living room':'Back garden';
  tip.hidden=library.hidden=tray.hidden=!editing;residentsPreview.hidden=editing;
  tip.textContent=readOnly?'Preview only. Return to your own profile to make changes.':pending?'Tap the scene to place '+homeThings[pending].name.toLowerCase()+'.':p?'Drag to move '+homeThings[p.kind].name.toLowerCase()+', or use the arrows.':'Tap an item in the scene to move it, or pick something below.';
  view.setAttribute('aria-label',(scene==='house'?'Decorated cottage':'Decorated garden')+' with '+state[scene].length+' decorations. Use the place and move buttons below for keyboard editing.');
  if(rebuild&&editing)renderTray();
  if(rebuild&&!editing)renderResidentsPreview();
  schedule();
 }
 function schedule(){
  if(!renderId)renderId=requestAnimationFrame(render);
 }
 function render(t){
  renderId=0;if(closed||!root.isConnected)return;
  if(root.hidden)return;
  const animate=!measure()&&!document.hidden;
  if(animate&&t-stamp<67){schedule();return}
  stamp=t;
  paintHome(view.getContext('2d'),state,scene,actors,{selection:focusId,ghost:drag?.ghost,time:animate?t/1040:0});
  if(animate)schedule();
 }
 async function updateResidents(){
  const identify=item=>[item.id,item.src,item.pet?.look,item.pet?.stage].join(':');
  const current=()=>readOnly?baseCharacters:selectedActors(role,state);
  const request=current(),key=request.map(identify).join('|');
  const next=await loadHomeResidents(request);
  if(closed||key!==current().map(identify).join('|'))return;
  actors=next;schedule();
 }
 function defaultPoint(){
  const used=new Set(state[scene].map(p=>p.x+','+p.y));
  for(let i=0;i<21;i++){const p=houseZone(scene,i);if(!used.has(p.x+','+p.y))return p}
  return houseZone(scene,state[scene].length)
 }
 function place(x,y){
  if(!pending||readOnly)return;
  const newId=crypto.randomUUID();
  const next=addHomeThing(state,scene,pending,x,y,newId);
  if(next===state){say('This scene is full. Remove an item to make room.');return}
  focusId=newId;pending='';save(next);
 }
 function move(x,y){
  if(readOnly||!focusId)return;
  const next=moveHomeThing(state,scene,focusId,x,y);
  if(!save(next)&&next===state)say('At the edge of the scene.');
 }
 function surfacePoint(event){
  const rect=view.getBoundingClientRect();return {
   x:(event.clientX-rect.left)/rect.width*W,
   y:(event.clientY-rect.top)/rect.height*H
  };
 }
 function target({x,y}){
  const hit=state[scene].flatMap(p=>{
   const flat=['rug','path','pond'].includes(p.kind),tall=['tree','greenhouse','bookshelf','swing','mobile','fireplace','lamp'].includes(p.kind),wide=['sofa','rug','pond','piano'].includes(p.kind);
   const extent=[wide?54:27,flat?18:tall?70:45];
   if(Math.abs(p.x-x)>extent[0]||y>p.y+14||p.y-y>extent[1])return [];
   return [{item:p,d:Math.hypot((p.x-x)*.73,p.y-y-(flat?0:tall?28:16))+(flat?16:0)}];
  });
  return hit.sort((a,b)=>a.d-b.d)[0]?.item;
 }
 view.onpointerdown=event=>{
  if(!editing||readOnly||!event.isPrimary||event.button!==0||mode!=='Decor')return;
  const p=surfacePoint(event);
  if(pending){place(p.x,p.y);return}
  const item=target(p);
  if(!item){focusId='';update();return}
  focusId=item.id;drag={id:item.id,pointer:event.pointerId,starting:item,dx:p.x-item.x,dy:p.y-item.y,p};
  view.setPointerCapture(event.pointerId);update();
 };
 view.onpointermove=event=>{
  if(drag?.pointer!==event.pointerId)return;
  const p=surfacePoint(event);
  if(!drag.ghost&&Math.hypot(p.x-drag.p.x,p.y-drag.p.y)<7)return;
  const next=snapPoint(scene,p.x-drag.dx,p.y-drag.dy);
  if(next){drag.ghost={id:drag.id,...next};schedule()}
 };
 view.onpointerup=event=>{
  if(drag?.pointer!==event.pointerId)return;
  const ghost=drag.ghost;drag=null;
  if(ghost)move(ghost.x,ghost.y);else schedule();
 };
 view.onpointercancel=view.onlostpointercapture=()=>{drag=null;schedule()};
 function itemControl(p){
  const n=make('div','','loom-home-item-control');const meta=homeThings[p.kind];
  n.append(make('strong',meta.name));
  const arrows=make('div','','loom-home-arrows');
  for(const [key,dx,dy,text] of [['left',-18,0,'←'],['up',0,-15,'↑'],['down',0,15,'↓'],['right',18,0,'→']]){
   const b=button(text,()=>{
    const current=currentProp();if(!current)return;
    move(current.x+dx,current.y+dy);
    tray.querySelector('[data-move='+key+']')?.focus({preventScroll:true});
   });
   b.dataset.move=key;b.setAttribute('aria-label','Move '+key);b.disabled=readOnly;arrows.append(b);
  }
  n.append(arrows);
  if(isPlant(p.kind)){
   const water=button(p.wet?'Dry soil':'Water',()=>save(waterHomeThing(state,scene,p.id),p.wet?'Soil dried.':'Plant watered.'));water.disabled=readOnly;n.append(water);
  }
  const del=button('Remove',()=>{const id=p.id;focusId='';save(removeHomeThing(state,scene,id),'Decoration removed.');});del.disabled=readOnly;n.append(del);return n;
 }
 function decor(){
  const items=Object.entries(homeThings).filter(([,p])=>p.scene===scene);
  const shelf=make('div','','loom-home-shelf');
  for(const [key,p] of items){
   const item=button('',()=>{
    if(readOnly)return;
    if(p.days>state.best){say(p.name+' unlocks at a '+p.days+'-day Petals Streak.');return}
    pending=key;focusId='';update();
    tray.querySelector('[data-prop="'+key+'"]')?.focus({preventScroll:true});
   },'loom-home-card');
   item.dataset.prop=key;selected(item,pending===key);
   const icon=Object.assign(make('canvas'),{width:68,height:55});icon.setAttribute('aria-hidden','true');homeObjectIcon(icon,key);
   item.append(icon,make('strong',p.name),make('small',p.days>state.best?p.days+' days':'Available'));
   item.dataset.locked=String(p.days>state.best);shelf.append(item);
  }
  tray.append(shelf);
  if(pending){
   const p=defaultPoint();const b=button('Place '+homeThings[pending].name,()=>place(p.x,p.y),'primary');
   tray.append(push(make('div','','loom-home-place'),b,button('Cancel',()=>{pending='';update()})));
  }
  const pp=currentProp();
  if(pp)tray.append(itemControl(pp));
  if(state[scene].length){
   const list=make('select');list.setAttribute('aria-label','Select a placed decoration');
   list.append(Object.assign(make('option','Select a placed item to move'),{value:''}));
   state[scene].forEach((p,i)=>list.append(Object.assign(make('option',homeThings[p.kind].name+' · '+(i+1)),{value:p.id})));
   list.value=focusId;list.onchange=()=>{focusId=list.value;pending='';update();tray.querySelector('select')?.focus({preventScroll:true})};
   tray.append(list);
  }
 }
 function style(){
  for(const key of homeFinishes(scene)){
   const part=make('section','','loom-home-style-block');part.append(make('h3',finishLabels[key]));
   const row=make('div','','loom-home-swatches');
   for(const [id,option] of Object.entries(finishes[key])){
    const b=button('',()=>option.days>state.best?say(option.label+' unlocks at '+option.days+' days.'):save(updateFinish(state,key,id)),'loom-home-swatch');
    selected(b,state.look[key]===id&&!state.paint[key]);b.dataset.locked=String(option.days>state.best);
    const swatch=make('span','','loom-home-color');swatch.style.backgroundColor=option.color;swatch.dataset.pattern=option.pattern;
    b.append(swatch,make('strong',option.label),option.days>state.best?make('small',option.days+' days'):document.createTextNode(''));row.append(b);
   }
   part.append(row);
   const input=Object.assign(make('input'),{type:'color',value:homeFinish(state,key).color,disabled:state.best<7||readOnly});
   input.onchange=()=>save(updateTint(state,key,input.value));
   part.append(push(make('label','','loom-home-custom'),input,make('span',state.best>=7?'Custom '+finishLabels[key].toLowerCase()+' color':'Custom color · 7 days')));
   tray.append(part);
  }
 }
 function residents(){
  const available=readOnly?baseCharacters:choices(role),shown=readOnly?baseCharacters.map(a=>a.id):selectedActors(role,state).map(a=>a.id);
  tray.append(make('p','Choose up to eight residents to show at once. Every pet you adopt becomes available here.','muted loom-home-residents-note'));
  const row=make('div','','loom-home-residents');
  for(const a of available){
   const b=button('',()=>{
    const next=shown.includes(a.id)?shown.filter(id=>id!==a.id):[...shown,a.id];
    if(next.length>8){say('This scene can show eight residents at a time.');return}
    if(save({...state,residents:next},'Residents saved.'))void updateResidents();
   },'loom-home-resident');
   b.disabled=readOnly;selected(b,shown.includes(a.id));
   const image=Object.assign(make('canvas'),{width:62,height:56});image.setAttribute('aria-hidden','true');
   void homeResidentPixels(a).then(sprite=>{
    if(!sprite)return;
    const g=image.getContext('2d');g.imageSmoothingEnabled=false;
    const w=sprite.width*2,h=sprite.height*2;
    g.drawImage(sprite,Math.round((62-w)/2),Math.round((56-h)/2),w,h);
   });
   b.append(image,make('span',a.name));row.append(b);
  }
  tray.append(row)
 }
 function renderResidentsPreview(){
  const pets=readOnly?[]:owned(role);
  const heading=push(make('div','','loom-nest-resident-head'),make('h2','At home now'),button(pets.length?pets.length+' '+(pets.length===1?'pet':'pets'):'Meet the pets',openPets));
  residentsPreview.replaceChildren(heading);
  if(!pets.length)residentsPreview.append(make('p','Pia and Ember are here. Check in together to welcome your first pet.','loom-home-hint'));
  for(const pet of pets){
   const icon=Object.assign(make('canvas'),{width:32,height:32});icon.setAttribute('aria-hidden','true');
   const b=button('',()=>openPet?.(pet.id),'loom-nest-pet-row');
   b.append(icon,push(make('span'),make('strong',pet.name),make('small',(coatNames[pet.look]||petsById[pet.id].title)+' · '+petStages[pet.stage])),make('span','View ›','loom-nest-view'));
   residentsPreview.append(b);
   void homeResidentPixels({id:pet.id,pet,tint:petsById[pet.id].tint}).then(sprite=>{if(sprite)icon.getContext('2d').drawImage(sprite,0,0)});
  }
  const next=Object.entries(homeThings).filter(([,item])=>item.days>state.best).sort((a,b)=>a[1].days-b[1].days)[0];
  if(next&&!readOnly){const item=next[1],icon=Object.assign(make('canvas'),{width:68,height:55});icon.setAttribute('aria-hidden','true');homeObjectIcon(icon,next[0]);
   residentsPreview.append(push(button('',()=>{changeScene(item.scene);openDecor?.()},'loom-nest-reward'),icon,push(make('span'),make('strong',item.name),make('small','Unlocks at a '+item.days+'-day best streak')),make('span','Decor ›','loom-nest-view')));
  }
 }
 function petsChanged(e){if(e.detail?.role!==role||closed||readOnly)return;update();void updateResidents()}
 window.addEventListener('loom:pets-changed',petsChanged);
 function renderTray(){
  if(tray.dataset.view)scrollOffsets.set(tray.dataset.view,[...tray.querySelectorAll('.loom-home-shelf,.loom-home-swatches,.loom-home-residents')].map(el=>el.scrollLeft));
  tray.replaceChildren();tray.dataset.view=scene+':'+mode;
  if(mode==='Decor')decor();else if(mode==='Style')style();else if(mode==='Residents')residents();
  const before=scrollOffsets.get(tray.dataset.view)||[];
  tray.querySelectorAll('.loom-home-shelf,.loom-home-swatches,.loom-home-residents').forEach((el,i)=>{el.scrollLeft=before[i]||0});
 }
 update();void updateResidents();
 if(!readOnly)queueHomeWidgetRefresh(role);
 Promise.resolve(readOnly?[]:read()).then(days=>{
  if(closed)return;
  loaded=true;
  const next=setHomeEarned(state,days);
  if(next.best>state.best){state=next;write(homeKey(role),state)}
  update();
 }).catch(()=>{loaded=true;update();say('Could not load your streak. Previously unlocked items are still available.')});
 return {root,showScene:changeScene,setEditing(value){editing=value;mode='Decor';pending='';focusId='';drag=null;update()},draw(){schedule()},stop(){closed=true;drag=null;cancelAnimationFrame(renderId);window.removeEventListener('loom:pets-changed',petsChanged)},back(){
  if(!editing)return false;
  if(pending||focusId){pending='';focusId='';update();return true}
  if(mode!=='Decor'){mode='Decor';update();return true}
  return false
 }};
}
