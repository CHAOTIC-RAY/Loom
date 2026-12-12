import {floralIcon} from './floral-icons.js';
import {petalsAllowed,petalsSummary} from './loom-petals.js';
import {petalRewardPreview} from './loom-petal-reward-pages.js';
import {petalRewards,readPetalRewards,savePetalCosmetic,clearPetalRewards} from './loom-petal-rewards.js';

export {readPetalRewards,clearPetalRewards};
export function applyPetalCosmetics(settings,root=globalThis.document.documentElement,storage){
 const equipped=petalsAllowed(settings)?readPetalRewards(undefined,{storage}).equipped:null;
 if(equipped)root.dataset.petalCosmetic=equipped;
 else delete root.dataset.petalCosmetic;
}
export const syncPetalStoreRewards=(days,storage)=>readPetalRewards(petalsSummary(days).best,{storage});
export function mountPetalStore({node,add,button,primary,settings,read,openColoring,openStreak,storage,avatar='./assets/peony.webp'}){
 const root=node('section',null,'loom-petal-store');
 const heading=node('h1','Store');
 const accent=add(node('span',null,'petal-store-symbol'),floralIcon('Store'));
 accent.setAttribute('aria-hidden','true');
 root.append(add(node('header',null,'petal-store-header'),
  add(node('div'),node('p','PETAL REWARDS','eyebrow'),heading,node('p','Little rewards that grow with your streak. No purchases.','muted')),
  accent));
 if(!petalsAllowed(settings)){
  root.append(node('p','Petal rewards are unavailable in this view.','muted'));return root;
 }
 const stat=node('div',null,'petal-store-streak');
 const shelf=node('ul',null,'petal-store-shelf');
 const live=node('p','Loading rewards…','muted petal-store-status');
 live.setAttribute('role','status');
 root.append(stat,shelf,live);
 const byId=new Map();
 function draw(days,state,focus=null){
  const {count,best}=petalsSummary(days);
  const next=petalRewards.find(item=>!state.unlocked.includes(item.id));
  const progress=node('progress');progress.max=next?.days??petalRewards.at(-1).days;
  progress.value=Math.min(progress.max,best);
  progress.setAttribute('aria-label',next?'Progress toward '+next.title:'All rewards earned');
  const milestones=add(node('div',null,'petal-store-tallies'),
   add(node('div'),node('span','Current streak','muted'),node('strong',count+' '+(count===1?'day':'days'))),
   add(node('div'),node('span','Personal best','muted'),node('strong',best+' '+(best===1?'day':'days'))));
  stat.replaceChildren(milestones,progress,add(node('div',null,'petal-store-streak-foot'),
   node('p',next?'Next reward: '+next.title+' at '+next.days+' days.':'All rewards unlocked.','muted'),
   openStreak&&button('Check in',openStreak)));
  shelf.replaceChildren();byId.clear();
  for(const item of petalRewards){
   const unlocked=state.unlocked.includes(item.id),equipped=state.equipped===item.id;
   const card=node('li',null,'petal-store-card');card.dataset.reward=item.id;card.dataset.unlocked=String(unlocked);
   const preview=node('span',null,'petal-store-preview');preview.setAttribute('aria-hidden','true');
   if(item.kind==='cosmetic'){
    preview.dataset.showCosmetic=item.id;
    preview.append(Object.assign(node('img'),{src:avatar,alt:'',width:160,height:160}));
   }else{
    preview.append(Object.assign(node('img'),{src:petalRewardPreview(item.id),alt:'',width:160,height:160}));
   }
   const chip=node('span',equipped?'Wearing it':unlocked?'Unlocked':item.days+'-day streak','petal-store-tag');
   const detail=add(node('div',null,'petal-store-copy'),chip,node('h2',item.title),node('p',item.copy,'muted'));
   if(unlocked){
    const action=(item.kind==='cosmetic'&&!equipped?primary:button)(equipped?'Remove':item.kind==='cosmetic'?'Equip':'Open in coloring',()=>{
     if(item.kind==='coloring'){openColoring(item.id==='secret-garden'?'petal-rewards':'reward-moonlit-bloom');return}
     try{
      const wearing=savePetalCosmetic(equipped?null:item.id,{storage});
      applyPetalCosmetics(settings,document.documentElement,storage);
      live.textContent=equipped?'Cosmetic removed.':item.title+' equipped.';
      draw(days,wearing,item.id);
     }catch{live.textContent='Could not save your cosmetic. Try again.'}
    });
    action.setAttribute('aria-label',equipped?'Remove '+item.title:item.kind==='cosmetic'?'Equip '+item.title:'Open '+item.title+' in coloring');
    detail.append(action);byId.set(item.id,action);
   }
   card.append(preview,detail);shelf.append(card);
  }
  byId.get(focus)?.focus({preventScroll:true});
 }
 let refreshed=false;
 root.addEventListener('loom:petals-change',event=>{
  if(!Array.isArray(event.detail))return;
  refreshed=true;draw(event.detail,syncPetalStoreRewards(event.detail,storage));live.textContent='';
 });
 read().then(days=>{
  if(!root.isConnected||refreshed)return;
  draw(days,syncPetalStoreRewards(days,storage));live.textContent='';
 }).catch(()=>{live.textContent='Could not load your streak. Leave Store and try again.'});
 root.append(node('p','A check-in is enough. You never need to log anything personal. Rewards you earn stay unlocked on this device.','muted petal-store-fine'));
 return root;
}
