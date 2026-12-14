import {homeResidentPixels} from './loom-home-resident-pixels.js';
import {pets,petsById,petStages,coatNames,petArt,petName,adopt,nextReward,rewardChoices,advanceCollection,collectionState,sharedProgress} from './loom-streak-pets-model.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';

const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const add=(n,...child)=>{n.append(...child.filter(Boolean));return n};
const btn=(label,run,cls='quiet')=>Object.assign(el('button',label,cls),{type:'button',onclick:run});
const portrait=pet=>pet.look==='original'&&poseStarters.has(pet.id)?'./assets/streak-pets/'+pet.id+'-pose-1.webp':petArt(pet);
const art=(pet,cls)=>Object.assign(el('img','',cls),{src:cls==='loom-pet-portrait'?portrait(pet):petArt(pet),alt:'',decoding:'async',draggable:false});
const pixelThumb=pet=>{const image=Object.assign(el('img','','loom-pet-thumb'),{alt:'',decoding:'async',draggable:false});void homeResidentPixels({id:pet.id,pet,tint:petsById[pet.id].tint}).then(sprite=>{if(sprite)image.src=sprite.toDataURL()}).catch(()=>{});return image;};
const defaultPet=id=>({id,stage:0,look:'original'});
const reduced=()=>document.documentElement.dataset.reduced==='true'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const swing=(y=0,r=0,x=0,s=1)=>({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+s+','+(2-s)+')'});
const actions={
 cat:[swing(),swing(-4,-5),swing(-9,4),swing(-3,-4),swing()],
 duck:[swing(),swing(-3,6),swing(-13,-6,6),swing(-4,5),swing()],
 dog:[swing(),swing(-2,-5),swing(-2,6),swing(-1,-4),swing()],
 cockatiel:[swing(),swing(-4,7),swing(-11,-3),swing(-2,6),swing()],
 bunny:[swing(),swing(3,-2,0,1.05),swing(-23,3),swing(2,0,0,1.05),swing()],
 frog:[swing(),swing(4,-4,0,1.07),swing(-26,6,7),swing(3,0,0,1.06),swing()],
 fox:[swing(),swing(-1,-10,-3),swing(-2,8,3),swing(-2,-5,-2),swing()],
 bear:[swing(),swing(1,-4,0,1.025),swing(-8,2,0,.94),swing(-7,-2,0,.96),swing()],
 otter:[swing(),swing(-8,-7,-5),swing(-2,5,7),swing(-6,-2,0),swing()],
 axolotl:[swing(),swing(-2,-4,-3,.99),swing(-4,4,3,1.025),swing(-2,-3,-3),swing()],
 penguin:[swing(),swing(-4,-8,-10),swing(-3,8,10),swing(-2,-6,-5),swing()],
 turtle:[swing(),swing(2,-2,0,1.04),swing(-3,2,10,.93),swing(-3,0,7,.96),swing()],
 hedgehog:[swing(),swing(4,-8,-2,1.04),swing(2,13,3,1.09),swing(-1,-4),swing()],
 raccoon:[swing(),swing(-3,-4,-1),swing(-4,12,3),swing(-4,12,3),swing()],
 fawn:[swing(),swing(-7,-4,-5),swing(1,2),swing(-12,5,5),swing()],
 parakeet:[swing(),swing(-4,8,-4),swing(-12,-9,3),swing(-3,5),swing()],
 alpaca:[swing(),swing(-1,-4,-4),swing(-3,6,4),swing(-1,-3,-2),swing()],
 squirrel:[swing(),swing(-5,-3,-8),swing(-13,6,9),swing(-3,1,5),swing()],
 'red-panda':[swing(),swing(-3,-7,-4),swing(-2,7,5),swing(-2,-5,-3),swing()],
 hamster:[swing(),swing(3,-2,0,1.04),swing(-13,3),swing(2,-1,0,1.035),swing()]
};
const durations={turtle:1450,bear:1260,fawn:1120,squirrel:730,bunny:750,frog:860};
const opts={duration:900,easing:'ease-in-out'};
const poseStarters=new Set(['cat','duck','cockatiel']);
function showMotion(stage,picture,pet,name){
 stage.getAnimations({subtree:true}).filter(a=>a.effect?.target!==stage&&!a.animationName).forEach(a=>a.cancel());
 stage.querySelectorAll('.loom-pet-action-frame,.loom-pet-hearts').forEach(n=>n.remove());
 if(reduced())return;
 const ms=durations[pet.id]||900;
 if(name==='trick'&&pet.id==='dog'&&pet.look==='original'){
  const frame=Object.assign(new Image(),{src:'./assets/streak-pets/dog-trick.webp',alt:'',className:'loom-pet-action-frame'});
  stage.append(frame);
  const token=Symbol();stage.motion=token;
  void frame.decode().then(()=>{
   if(stage.motion!==token||!stage.isConnected){frame.remove();return}
   const duration=3180;
   frame.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.9},{opacity:0}],{duration}).finished.then(()=>frame.remove()).catch(()=>{});
   picture.animate([{opacity:1},{opacity:0,offset:.08},{opacity:0,offset:.9},{opacity:1}],{duration});
  }).catch(()=>{frame.remove();picture.animate(actions.dog,opts)});
  return;
 }
 if(name==='trick'&&poseStarters.has(pet.id)&&pet.look==='original'&&globalThis.Image){
  const frames=Array.from({length:5},(_,i)=>Object.assign(new Image(),{src:'./assets/streak-pets/'+pet.id+'-pose-'+i+'.webp',alt:'',className:'loom-pet-action-frame'}));
  const token=Symbol();stage.motion=token;
  void Promise.all(frames.map(i=>i.decode())).then(()=>{
   if(stage.motion!==token||!stage.isConnected)return;
   stage.append(...frames);
   const path=[0,1,2,3,4,4,3,2,1,0];
   for(const [i,frame] of frames.entries()){
    const keys=[{opacity:0,offset:0},...path.map((step,j)=>({opacity:step===i?1:0,offset:.12+j*.76/(path.length-1)})),{opacity:0,offset:1}];
    frame.animate(keys,{duration:1100,easing:'linear'});
   }
   const effect=picture.animate([{opacity:1},{opacity:0,offset:.12},{opacity:0,offset:.88},{opacity:1}],{duration:1100});
   effect.finished.then(()=>frames.forEach(f=>f.remove())).catch(()=>{});
  }).catch(()=>picture.animate(actions[pet.id],{...opts,duration:ms}));
  return;
 }
 stage.motion=null;
 const movement=name==='trick'?actions[pet.id]:name==='rest'?
  [swing(),swing(3,-3,0,1.02),swing(3,-3,0,1.02),swing()]:
  [swing(),swing(-8,-3),swing(-17,4),swing(1,-1,0,1.025),swing()];
 picture.animate(movement,{...opts,duration:name==='rest'?1550:ms});
 if(name==='play'){
  const hearts=el('span','✦','loom-pet-hearts');hearts.setAttribute('aria-hidden','true');stage.append(hearts);
  hearts.animate([{opacity:0,transform:'translateY(10px) scale(.5)'},{opacity:1,offset:.32},{opacity:0,transform:'translateY(-32px) scale(1.25)'}],{duration:ms})
   .finished.then(()=>hearts.remove()).catch(()=>{});
 }
}
const settingsKey=role=>'loom-streak-pets:v1:'+role;
export function clearLocalPetCollection(role){
 try{
  const base='loom-streak-pets-share:v1:'+role+':';
  const keys=Object.keys(localStorage).filter(k=>k.startsWith(base));
  keys.forEach(k=>localStorage.removeItem(k));
  localStorage.removeItem(settingsKey(role));
  return true;
 }catch{return false}
}
export function saveSharedPetProgress(role,{own,partner}){
 try{
  const key=settingsKey(role);
  const record=JSON.parse(localStorage.getItem(key))||{};
  const next=advanceCollection(record.collection,sharedProgress(own,partner));
  if(JSON.stringify(next)!==JSON.stringify(record.collection))localStorage.setItem(key,JSON.stringify({collection:next}));
 }catch{}
}
export function mountStreakPets({remote,read,role,readOnly=false,openHabitat}){
 const root=el('section','','loom-streak-pets');
 const view=el('div','','loom-pet-view');
 const status=el('p','','loom-pet-status muted');status.setAttribute('role','status');
 let tab='home',fresh=null,failed=false,editing=false,choice=null,stopped=false,connected=false,sync=null,state=collectionState(null);
 function storage(action,value){
  try{return action==='set'?(localStorage.setItem(settingsKey(remote?.role||role),JSON.stringify(value)),true):JSON.parse(localStorage.getItem(settingsKey(remote?.role||role)))}catch{return action==='set'?false:null}
 }
 function record(){return readOnly?{}:storage('get')||{}}
 function save(value){return storage('set',value)}
 function current(){return remote?.enabled()===true}
 function update(next){
  if(readOnly)return false;
  if(!save({collection:next})){status.textContent='This device could not save your pet. Free up storage and try again.';return false}
  state=next;window.dispatchEvent(new CustomEvent('loom:pets-changed',{detail:{role}}));return true;
 }
 function mode(page){
  tab=page;editing=false;choice=null;render();
  view.querySelector('h3')?.focus({preventScroll:true});
 }
 root.append(view,status);
 function flowerProgress(p){
  const days=p.born?state.shared.filter(day=>day>p.born).length:0;
  const target=p.stage===0?7:21;
  return add(el('div','','loom-pet-growth'),el('h4',p.stage===2?'Fully grown':'Growing together'),
   Object.assign(el('progress'),{max:target,value:Math.min(days,target),'ariaLabel':'Pet growth'}),
   el('small',days+' growth '+(days===1?'day':'days')+(p.stage===2?'':' · Next stage at '+target)));
 }
 function selectPet(id){if(state.owned.some(p=>p.id===id)&&state.active!==id)update({...state,active:id});mode('home')}
 function roster(){
  if(state.owned.length<2)return null;
  return add(el('div','','loom-pet-roster'),...state.owned.map(p=>{
   const b=add(btn('',()=>selectPet(p.id),'loom-pet-resident'),pixelThumb(p),el('span',p.name));
   b.setAttribute('aria-pressed',String(p.id===state.active));return b;
  }));
 }
 function ownedHero(p){
  const header=add(el('div','','loom-pet-identity'),el('p','YOUR COMPANIONS','eyebrow'),title(p.name),el('p',(coatNames[p.look]||petsById[p.id].title)+' · '+petStages[p.stage],'loom-pet-subtitle muted'));
  view.append(header,scene(p),flowerProgress(p),roster()||document.createTextNode(''));
  if(editing){view.append(edit(p));return}
  view.append(add(el('div','','loom-pet-controls loom-pet-shortcuts'),btn('Customize',()=>{editing=true;render();view.querySelector('input')?.focus()}),btn('Collection',()=>mode('collection'))));
  if(openHabitat)view.append(btn('Back garden ›',()=>openHabitat('garden'),'quiet loom-pet-garden'));
 }
 const title=msg=>Object.assign(el('h3',msg),{tabIndex:-1});
 function render(){
  view.dataset.petView=tab;
  view.replaceChildren();
  if(tab==='collection'){
   view.append(btn('‹ Back to pets',()=>mode('home')),title('Pet collection'),el('p','Meet the whole collection. Keep checking in together to unlock more friends.','muted'));
   const grid=el('div','','loom-pet-grid');
   for(const p of pets){
    const own=state.owned.find(a=>a.id===p.id);
    const tile=btn('',()=>{if(own){selectPet(p.id)}else{choice=p.id;preview()}},'loom-pet-tile');
    tile.append(pixelThumb(own||defaultPet(p.id)),el('strong',own?.name||p.title),own?el('small','In your habitat'):document.createTextNode(''));
    tile.setAttribute('aria-label',own?'Visit '+own.name:'Preview '+p.title);
    grid.append(tile);
   }
   view.append(grid);return;
  }
  if(!remote){
   if(state.active)ownedHero(state.owned.find(x=>x.id===state.active));
   view.append(title('Grow together'),el('p','Link with your partner to earn pets together. You can preview every pet now.','muted'),btn('Browse the pets',()=>mode('collection'),'primary'));return;
  }
  if(!current()){
   if(state.active)ownedHero(state.owned.find(x=>x.id===state.active));
   view.append(title('Grow together'),el('p','When you both check in on the same day, it counts toward your shared streak. Once you both turn this on, only your check-in dates from today onward are shared. Names and coats stay on this device.','muted'),
   btn('Start our shared streak',()=>{if(remote.setEnabled()){connected=true;begin();window.dispatchEvent(new Event('loom:pet-share-changed'));render()}else status.textContent='This device could not save your choice.'},'primary'));
   if(!state.active)view.append(btn('Browse the pets',()=>mode('collection')));
   return;
  }
  const info=el('p',fresh?`${fresh.count} shared ${fresh.count===1?'day':'days'} · Best ${state.best}`:failed?'Could not sync just now. Your pets are safe on this device.':'Waiting for your partner’s check-ins…','loom-pet-progress');
  info.setAttribute('data-shared-days','');
  const checkIns=add(el('div','','loom-pet-checkins'),info);
  if(fresh)checkIns.append(el('p',`Today: ${fresh.ownToday?'you checked in':'you haven’t checked in'} · ${fresh.partnerToday?'partner checked in':'waiting for your partner'}`,'muted loom-pet-today'));
  if(!state.owned.length&&!rewardChoices(state).length){
   view.append(title('Meet your first pet'),el('p','Check in on three days in a row together, then choose any starter: cat, duck, puppy or cockatiel.','muted'),btn('Browse the pets',()=>mode('collection'),'primary'));
  }
  if(state.active)ownedHero(state.owned.find(x=>x.id===state.active));
  const choices=rewardChoices(state);
  if(choices.length){
   view.append(title(state.owned.length?'A new gift is ready':'Choose your first pet'));
   if(choice&&choices.includes(choice))view.append(nameForm(choice));
   else {
    const grid=el('div','','loom-pet-grid');
    for(const [i,id] of choices.entries()){
     const p=petsById[id],b=btn('',()=>{choice=id;render();view.querySelector('input')?.focus()},'loom-pet-tile');
     b.append(pixelThumb(defaultPet(id)),el('strong',p.title),el('small',state.owned.length?'Gift '+(i+1):p.kind));grid.append(b);
    }
    view.append(grid);
   }
  }else if(state.owned.length<pets.length&&state.owned.length){
   view.append(el('p',`Next gift: ${nextReward(state)} shared check-ins in total. Missed days never take pets away.`,'muted loom-pet-next'));
  }
  view.append(checkIns);
  const disconnect=btn('Stop sharing check-ins',async()=>{
   if(disconnect.disabled||!confirm('Stop sharing check-in dates for Streak Pets? The pets you already adopted stay on this device.'))return;
   disconnect.disabled=true;
   try{await remote.clear();connected=false;fresh=null;sync?.stop();render()}
   catch{status.textContent='Could not stop sharing yet. Try again when you’re online.';disconnect.disabled=false}
  },'quiet loom-pet-optout');view.append(disconnect);
 }
 function scene(p){
  const stage=el('div','','loom-pet-stage'),picture=art(p,'loom-pet-portrait');
  stage.style.setProperty('--pet-tone',petsById[p.id].tint);
  stage.style.setProperty('--pet-grow',String([.87,.94,1][p.stage]));
  stage.append(picture);stage.dataset.cutout=String(picture.src.includes('-pose-'));
  const bar=el('div','','loom-pet-controls');
  for(const [name,caption] of [['trick',petsById[p.id].action],['play','Play'],['rest','Settle']]){
   bar.append(btn(caption,()=>{
    showMotion(stage,picture,p,name);
    status.textContent=name==='trick'?`${p.name} is showing off.`:name==='play'?`${p.name} is playing.`:`${p.name} is settling in.`;
   }));
  }
  return add(el('div','','loom-pet-scene'),stage,bar);
 }
 function field(label,value=''){
  const input=Object.assign(el('input'),{value,maxLength:48,required:true,placeholder:'Choose a name',autocomplete:'off'});
  return {input,label:add(el('label','','field'),el('span',label),input)};
 }
 function edit(p){
  const f=field('Pet name',p.name),select=el('select');
  for(const key of ['original',...petsById[p.id].looks]){
   const option=el('option',coatNames[key]||'Original');option.value=key;select.append(option);
  }
  select.value=p.look;
  select.onchange=()=>{const image=view.querySelector('.loom-pet-portrait');if(image){image.src=portrait({...p,look:select.value});image.parentElement.dataset.cutout=String(image.src.includes('-pose-'))}};
  const form=add(el('form','','loom-pet-form'),f.label,add(el('label','','field'),el('span','Breed, markings & palette'),select));
  const saveButton=Object.assign(el('button','Save changes','primary'),{type:'submit'});
  form.append(add(el('div','','loom-pet-controls'),btn('Cancel',()=>{editing=false;render()}),saveButton));
  form.onsubmit=e=>{e.preventDefault();const name=petName(f.input.value);if(!name)return f.input.focus();if(update({...state,owned:state.owned.map(x=>x.id===p.id?{...x,name,look:select.value}:x)})){editing=false;render()}};
  return form;
 }
 function nameForm(id){
  const s=defaultPet(id),f=field('Name your '+petsById[id].title.toLowerCase()),form=el('form','','loom-pet-form');
  form.append(art(s,'loom-pet-name-art'),f.label,add(el('div','','loom-pet-controls'),btn('Choose another',()=>{choice=null;render()}),Object.assign(el('button','Adopt','primary'),{type:'submit'})));
  form.onsubmit=e=>{
   e.preventDefault();const result=adopt(state,id,f.input.value);
   if(result!==state&&update(result)){choice=null;render();status.textContent='Welcome, '+petName(f.input.value)+'!'}
  };
  return form;
 }
 function preview(){
  if(!choice)return;
  const d=defaultPet(choice);
  view.dataset.petView='preview';
  view.replaceChildren(btn('All pets',()=>mode('collection')),Object.assign(el('h3',petsById[d.id].title),{tabIndex:-1}),scene({...d,name:petsById[d.id].title}));
  view.querySelector('h3').focus({preventScroll:true});
 }
 async function refresh(){
  if(!connected||stopped)return;
  try{
   const input=await read();
   const result=await remote.sync(input);
   if(stopped||!connected)return;
   const wasFailed=failed,before=JSON.stringify(fresh),after=sharedProgress(result.own,result.partner);
   fresh=after;failed=false;
   const changed=JSON.stringify(state)!==JSON.stringify(advanceCollection(state,fresh));
   if(changed)update(advanceCollection(state,fresh));
   if((changed||wasFailed||before!==JSON.stringify(fresh))&&tab==='home'&&!editing&&!choice){
    const focused=document.activeElement, label=focused?.textContent;
    const inView=view.contains(focused);render();
    if(inView)([...view.querySelectorAll('button')].find(b=>b.textContent===label)||view.querySelector('h3'))?.focus({preventScroll:true});
   }
  }catch(error){
   if(stopped||!connected)return;
   failed=true;
   if(tab==='home'&&!editing&&!choice&&!view.contains(document.activeElement))render();
   throw error;
  }
 }
 function begin(){
  sync?.stop();
  sync=startPartnerForegroundSync(refresh,{canRun:()=>connected&&root.isConnected&&!stopped,minMs:8000});
  requestAnimationFrame(()=>sync?.wake());
 }
 state=collectionState(record().collection);connected=current();
 render();if(connected)begin();
 return {root,selectPet,back(){if(editing||choice){if(tab==='collection')mode('collection');else mode('home');return true}if(tab!=='home'){mode('home');return true}return false},stop(){stopped=true;sync?.stop()}};
}
