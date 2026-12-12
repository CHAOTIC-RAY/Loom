import {dateKey,validDate,shift} from './model.js';

const starters=['cat','duck','dog','cockatiel'];
const row=(id,title,kind,action,tint,looks=[])=>Object.freeze({id,title,kind,action,tint,looks});
export const pets=Object.freeze([
 row('cat','Cat','Cat','Paw wave','#a43f64',['tabby','tuxedo','calico','petal-stripes','petal-spots','petal-points','oat-stripes','oat-spots','oat-points']),
 row('duck','Duck','Duck','Wing flutter','#9b6719',['butter','lavender','sage']),
 row('dog','Puppy','Dog','Tail wag','#a25338',['spaniel','poodle','corgi']),
 row('cockatiel','Cockatiel','Bird','Crest flick','#a56c27',['crested','budgie','lovebird']),
 row('bunny','Bunny','Rabbit','Ear bounce','#9a609d'),
 row('frog','Frog','Frog','Puddle hop','#65713d'),
 row('fox','Fox','Fox','Tail swish','#a44f2c'),
 row('bear','Bear','Bear','Big stretch','#976143'),
 row('otter','Otter','Otter','River bob','#866044'),
 row('axolotl','Axolotl','Axolotl','Gill ripple','#ab536f'),
 row('penguin','Penguin','Bird','Side-to-side waddle','#5c6278'),
 row('turtle','Turtle','Turtle','Slow peek','#65713d'),
 row('hedgehog','Hedgehog','Hedgehog','Little curl','#93694f'),
 row('raccoon','Raccoon','Raccoon','Curious tilt','#6f6479'),
 row('fawn','Fawn','Deer','Gentle prance','#975945'),
 row('parakeet','Parakeet','Bird','Wing flick','#437d82'),
 row('alpaca','Alpaca','Alpaca','Fluff shake','#8e6549'),
 row('squirrel','Squirrel','Squirrel','Quick scamper','#9e5537'),
 row('red-panda','Red Panda','Red panda','Tail sweep','#a74338'),
 row('hamster','Hamster','Hamster','Tiny bounce','#9a6433')
]);
export const petsById=Object.freeze(Object.fromEntries(pets.map(p=>[p.id,p])));
export const FIRST_DAYS=3;
export const REWARD_EVERY=7;
export const petStages=['Little','Growing','Grown'];
export const coatNames=Object.freeze({tabby:'Short plush tabby',tuxedo:'Longhair tuxedo',calico:'Curly calico',spaniel:'Silky spaniel',poodle:'Curly poodle',corgi:'Short-coat corgi',crested:'Cockatiel',budgie:'Budgie',lovebird:'Lovebird',butter:'Butter yellow',lavender:'Lavender and cream',sage:'Sage and cream','petal-stripes':'Petal stripes','petal-spots':'Petal spots','petal-points':'Petal points','oat-stripes':'Oat stripes','oat-spots':'Oat spots','oat-points':'Oat points'});
export function petName(x){
 return Array.from(String(x??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/\s+/g,' ')).slice(0,24).join('');
}
export function pairDays(raw,today=dateKey()){
 return [...new Set((Array.isArray(raw)?raw:[]).filter(day=>typeof day==='string'&&validDate(day)&&day<=today&&day>=shift(today,-399)))].sort();
}
export function sharedProgress(own,other,today=dateKey()){
 const left=new Set(pairDays(own,today)),right=new Set(pairDays(other,today));
 const days=[...left].filter(day=>right.has(day)).sort();
 const set=new Set(days),done=set.has(today),end=done?today:shift(today,-1);
 let count=0, best=0,run=0,previous=null;
 while(set.has(shift(end,-count)))count++;
 for(const day of days){run=previous&&shift(previous,1)===day?run+1:1;previous=day;best=Math.max(best,run)}
 return {count,best,days,ownToday:left.has(today),partnerToday:right.has(today)};
}
export function collectionState(s){
 const owned=[];
 for(const p of (Array.isArray(s?.owned)?s.owned:[]).slice(0,pets.length)){
  if(typeof p?.id!=='string'||!Object.hasOwn(petsById,p.id)||owned.some(x=>x.id===p.id))continue;
  const name=petName(p.name);if(!name)continue;
  owned.push({id:p.id,name,look:petsById[p.id].looks.includes(p.look)?p.look:'original',stage:Number.isInteger(p.stage)?Math.min(2,Math.max(p.stage,0)):0,
   born:typeof p.born==='string'&&validDate(p.born)?p.born:null});
 }
 const shared=Array.from(new Set((Array.isArray(s?.shared)?s.shared:[]).slice(-14600).filter(day=>typeof day==='string'&&validDate(day)))).sort();
 return {owned,shared,active:owned.some(p=>p.id===s?.active)?s.active:owned[0]?.id??null,best:Number.isInteger(s?.best)?Math.max(0,Math.min(s.best,400)):0};
}
export function advanceCollection(s,progress){
 const state=collectionState(s);state.best=Math.max(state.best,progress.best);
 state.shared=Array.from(new Set([...state.shared,...progress.days])).sort().slice(-14600);
 for(const pet of state.owned){
  const growth=pet.born?state.shared.filter(day=>day>pet.born).length:0;
  pet.stage=Math.max(pet.stage,growth>=21?2:growth>=7?1:0);
 }
 return state;
}
export function nextReward(state){
 return !state.owned.length?FIRST_DAYS:FIRST_DAYS+state.owned.length*REWARD_EVERY;
}
export function rewardChoices(state){
 if((state.owned.length?state.shared.length:state.best)<nextReward(state))return [];
 if(!state.owned.length)return starters;
 // Round-robin options, not a random purchase or a consumable reward.
 const remaining=pets.map(x=>x.id).filter(id=>!state.owned.some(p=>p.id===id));
 const offset=remaining.length?(state.owned.length*5)%remaining.length:0;
 return remaining.slice(offset).concat(remaining.slice(0,offset)).slice(0,3);
}
export function adopt(state,id,name,today=dateKey()){
 if(!rewardChoices(state).includes(id)||!petName(name)||!validDate(today))return state;
 return {...state,active:id,owned:[...state.owned,{id,name:petName(name),look:'original',stage:0,born:today}]};
}
export function petArt(pet){
 if(!pet||!Object.hasOwn(petsById,pet.id))return '';
 const {id,look,stage}=pet;
 const file=petsById[id].looks.includes(look)?'look-'+look:starters.includes(id)?id+'-'+(stage||0):id;
 return './assets/streak-pets/'+file+'.webp';
}
