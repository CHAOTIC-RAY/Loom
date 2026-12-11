import {dateKey,pretty,shift,validDate} from './model.js';
import {dayNutrition,entryTotals,foodKey,meals,nutrients,parseNutritionLabel,recentFoods,weekNutrition} from './loom-nutrition-model.js';
import {floralIcon,backArrow} from './floral-icons.js';

const fmt=(x,d=0)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:d}).format(x);
const countText=count=>count===1?'1 item':fmt(count)+' items';
const labelBasis={'100g':'per 100 g','100ml':'per 100 mL',serving:'per serving'};
const qtyLabel={'100g':'Amount (g)','100ml':'Amount (mL)',serving:'Number of servings'};
const amountText=x=>fmt(x.qty,2)+' '+({'100g':'g','100ml':'mL',serving:x.qty===1?'serving':'servings'}[x.basis]);

export function mountNutritionShortcut({node,add,button,read,open,insights=false}){
 const link=button('',open,'quiet loom-food-shortcut');link.hidden=true;link.dataset.nutritionShortcut='true';
 const label=node('strong',insights?'Nutrition insights':'Nutrition today');
 const value=node('span','','loom-food-shortcut-value');
 add(link,add(node('span',null,'loom-food-shortcut-icon'),floralIcon('nutrition')),label,value,floralIcon('next'));
 void read().then(state=>{
  if(!link.isConnected||!state.enabled)return;
  const day=dayNutrition(state.entries,dateKey()),week=weekNutrition(state.entries,dateKey());
  value.textContent=insights?(week.logged?week.logged+' of 7 days logged':'No logs this week'):
   (day.count?fmt(day.values.kcal.sum)+' kcal':'No food logged');
  link.hidden=false;
 }).catch(()=>{});
 return link;
}
export function mountNutrition({node,add,button,primary,read,enable,save,remove,favorite,openSheet,closeSheet,isSheetOpen,back,openInsights=false,available=true,draft=null}){
 const root=node('section',null,'loom-food-page');
 const heading=add(node('header',null,'loom-food-header'),backArrow(button,back),
  node('p','LOOM TOOLS','eyebrow'),node('h1','Calorie tracker'),
  node('p','A private food log, at your own pace.','muted'));
 const body=node('div',null,'loom-food-body'),notice=node('p','','loom-food-notice');
 notice.setAttribute('role','status');add(root,heading,notice,body);
 let state,day=dateKey(),stopped=false,screen=openInsights?'Trends':'Log',stopEditor=()=>{};
 let pendingDraft=available?draft:null;
 const showError=err=>{if(!stopped)notice.textContent=err?.message||'Could not update your food log. Try again.';};
 const update=async(fn,success='')=>{
  try{state=await fn();if(!stopped){draw();notice.textContent=success;}return true;}
  catch(error){showError(error);return false;}
 };
 const readout=(part,unit,total)=>{
  if(!part.known)return '—';
  return fmt(part.sum,unit==='kcal'?0:1)+' '+unit+(part.known<total?'*':'');
 };
 const card=(cls,...kids)=>add(node('section',null,'panel '+cls),...kids);
 const setDay=value=>{day=value;draw();};
 const dateRow=()=>{
  const p=button('Previous day',()=>setDay(shift(day,-1)),'quiet loom-food-date-arrow');p.replaceChildren(floralIcon('previous'));p.setAttribute('aria-label','Previous day');
  const n=button('Next day',()=>setDay(shift(day,1)),'quiet loom-food-date-arrow');n.replaceChildren(floralIcon('next'));n.setAttribute('aria-label','Next day');n.disabled=day>=dateKey();
  const picker=Object.assign(node('input'),{type:'date',value:day,max:dateKey(),ariaLabel:'Food log date'});
  picker.addEventListener('change',()=>{if(/^\d{4}-\d{2}-\d{2}$/.test(picker.value)&&picker.value<=dateKey())setDay(picker.value);});
  return add(node('div',null,'loom-food-date'),p,add(node('div'),node('strong',day===dateKey()?'Today':pretty(day,{weekday:'short',month:'short',day:'numeric'})),picker),n);
 };
 const summary=current=>{
  const hasPartial=nutrients.slice(1).some(([k])=>current.values[k].known>0&&current.values[k].known<current.count);
  const metric=(name,key,unit='g')=>add(node('div'),node('span',name),node('strong',readout(current.values[key],unit,current.count)));
  const extra=add(node('details',null,'loom-food-details'),node('summary','More nutrients'),add(node('div',null,'loom-food-macros'),metric('Fibre','fibre'),metric('Sugars','sugar'),metric('Salt','salt'),metric('Saturated fat','satFat'),metric('Sodium','sodium','mg'),metric('Cholesterol','cholesterol','mg')));
  return card('loom-food-summary',dateRow(),node('p','ENERGY LOGGED','eyebrow'),
   add(node('div',null,'loom-food-energy'),node('strong',current.count?fmt(current.values.kcal.sum):'—'),node('span','kcal')),
   node('p',current.count?countText(current.count)+' logged':'Nothing logged for this day yet.','muted'),
   add(node('div',null,'loom-food-macros'),metric('Protein','protein'),metric('Carbs','carbs'),metric('Fat','fat')),extra,
   hasPartial&&node('p','* Some items are missing these values. Totals include only reported amounts.','muted'));
 };
 const mealList=current=>add(node('section',null,'loom-food-meals'),...meals.map(meal=>{
  const entries=current.entries.filter(x=>x.meal===meal);
  const top=add(node('header'),node('h3',meal),button('Add',()=>editor({meal}),'quiet'));
  top.lastChild.setAttribute('aria-label','Add '+meal.toLowerCase());
  const list=node('ul');for(const x of entries){
   const totals=entryTotals(x);const row=button('',()=>editor({meal,seed:x,id:x.id}),'quiet loom-food-entry');
   add(row,add(node('span'),node('strong',x.name),node('small',amountText(x)+(x.brand?' · '+x.brand:''))),node('strong',fmt(totals.kcal)+' kcal'),floralIcon('next'));
   list.append(add(node('li'),row));
  }
  return card('loom-food-meal',top,entries.length?list:node('p','Nothing logged yet.','muted'));
 }));
 const chart=()=>{
  const week=weekNutrition(state.entries,day),max=Math.max(1,...week.days.map(x=>x.values.kcal.sum));
  const columns=add(node('ol',null,'loom-food-chart'),...week.days.map(x=>{
   const visual=node('span',null,'loom-food-column');visual.style.setProperty('--food-bar',String(x.values.kcal.sum/max));
   visual.dataset.logged=String(Boolean(x.count));visual.setAttribute('aria-hidden','true');
   const btn=button('',()=>{screen='Log';setDay(x.day);},'quiet loom-food-chart-day');
   btn.setAttribute('aria-label',pretty(x.day,{weekday:'long',month:'short',day:'numeric'})+': '+(x.count?fmt(x.values.kcal.sum)+' kcal logged':'Nothing logged'));
   add(btn,visual,node('small',pretty(x.day,{weekday:'short'})));return add(node('li'),btn);
  }));
  return card('loom-food-trends',dateRow(),node('p','LAST 7 DAYS','eyebrow'),
   node('h2',week.logged?fmt(week.average)+' kcal per logged day':'A week at a glance'),
   node('p',week.logged?week.logged+' of 7 days logged. Days without entries are not counted in the average.':'Your logged totals will show here.','muted'),columns,
   node('p','This shows what you logged, not a calorie target.','muted'));
 };
 const toggleButton=()=>button('Turn off tracker',async()=>{
  openSheet('NUTRITION','Hide the tracker?',node('p','Your food log stays on this device. You can bring it back from Tools.'),primary('Turn off tracker',async()=>{
   if(await update(()=>enable(false),'Calorie tracker turned off.'))closeSheet();
  }));
 },'quiet');
 function draw(){
  if(stopped||!state)return;
  if(!state.enabled){
   body.replaceChildren(card('loom-food-intro',node('p','OPTIONAL','eyebrow'),node('h2','Keep track of what you eat'),
    node('p','Log meals, scan a barcode, or review a photo of a nutrition label. When enabled, a small summary appears on Today and Insights.'),
    node('p','No weight goals or calorie targets are set for you. Your log is kept on this device; it is not shared, sent to AI, or included in journal backups.','muted'),
    primary('Enable calorie tracker',()=>update(()=>enable(true),'Calorie tracker enabled.'))));return;
  }
  const tabs=add(node('nav',null,'loom-food-tabs'),...['Log','Trends'].map(tab=>{
   const b=button(tab,()=>{screen=tab;draw();},'quiet');b.setAttribute('aria-pressed',String(screen===tab));return b;
  }));
  tabs.setAttribute('aria-label','Nutrition views');
  if(screen==='Trends'){body.replaceChildren(tabs,chart(),toggleButton());return;}
  const current=dayNutrition(state.entries,day);
  const actions=add(node('div',null,'loom-food-actions'),primary('Log food',()=>editor()),button('Scan barcode',()=>editor({start:'barcode'})),button('Scan label',()=>editor({start:'label'})));
  body.replaceChildren(tabs,summary(current),actions,mealList(current),toggleButton());
  if(pendingDraft){
   const next=pendingDraft;pendingDraft=null;
   editor({meal:next.meal,chatDraft:next});
  }
 }
 let lookupApi,scanApi;
 const lookup=()=>lookupApi??=import('./loom-food-lookup.js');
 const scanner=()=>scanApi??=import('./loom-food-scans.js');
 function editor({meal='Snack',seed=null,id=null,start='choose',chatDraft=null}={}){
  const draftDay=validDate(chatDraft?.day)&&chatDraft.day<=dateKey()?chatDraft.day:day;
  const draftValues=chatDraft?{day:draftDay,meal,
   name:chatDraft.query||meal+' entry',qty:chatDraft.qty??1,kcal:chatDraft.kcal}:{};
  stopEditor();const wrap=node('div',null,'loom-food-editor');
  let revision=0,cameraStream=null,controller=null;
  const alive=mark=>!stopped&&wrap.isConnected&&isSheetOpen()&&(mark===undefined||mark===revision);
  const cancel=()=>{revision++;controller?.abort();controller=null;cameraStream?.getTracks().forEach(x=>x.stop());cameraStream=null;};
  stopEditor=cancel;
  const status=node('p','','loom-food-notice');status.setAttribute('role','status');
  const step=(...kids)=>{cancel();status.textContent='';wrap.replaceChildren(...kids,status);};
  function review(value={},help='',requiredBasis=false){
   const form=node('form',null,'loom-food-form'),entryError=node('p','','error');entryError.setAttribute('role','alert');
   const row=(label,input)=>add(node('label',null,'field'),node('span',label),input);
   const input=(name,v,attrs={})=>Object.assign(node('input'),{name,value:String(v??''),...attrs});
   const select=(name,choices,selected)=>add(Object.assign(node('select'),{name,required:true}),...choices.map(([v,copy])=>Object.assign(node('option',copy),{value:v,selected:v===selected})));
   const basis=select('basis',[['','Choose one'],['serving','Per serving'],['100g','Per 100 g'],['100ml','Per 100 mL']],requiredBasis?'':value.basis||'serving');
   const needsAmount=Boolean(chatDraft?.qty&&value.source&&value.source!=='Manual');
   const defaultQty=()=>basis.value==='serving'?String(chatDraft?.qty??1):basis.value&&!needsAmount?'100':'';
   const qty=input('qty',value.qty??defaultQty(),{inputMode:'decimal',required:true,maxLength:10});
   const basisLabel=node('span',qtyLabel[basis.value]||'Amount');const qtyField=add(node('label',null,'field'),basisLabel,qty);
   const mealField=select('meal',meals.map(x=>[x,x]),value.meal||meal);
   const date=input('day',value.day||draftDay,{type:'date',max:dateKey(),required:true});
   const info=node('p','','loom-food-entry-math');info.setAttribute('aria-live','polite');
   const kcal=input('kcal',value.kcal,{inputMode:'decimal',required:true,maxLength:10});
   const numbers=add(node('div',null,'loom-food-form-grid'),row('Calories (kcal)',kcal),
    ...nutrients.slice(1).map(([k,title,unit])=>row(title+' ('+unit+')',input(k,value[k],{inputMode:'decimal',maxLength:10}))));
   const preview=()=>{const n=Number(kcal.value.replace(',','.')),q=Number(qty.value.replace(',','.'));info.textContent=kcal.value&&basis.value&&q>0&&n>=0&&Number.isFinite(n+q)?fmt(n*q/(basis.value==='serving'?1:100),1)+' kcal for this amount':'';};
   basis.addEventListener('change',()=>{basisLabel.textContent=qtyLabel[basis.value]||'Amount';qty.value=defaultQty();preview();});
   form.addEventListener('input',preview);preview();
   const actions=add(node('div',null,'loom-food-actions'),Object.assign(primary(id?'Save changes':'Log food',()=>{}),{type:'submit'}));
   const fav=button(state.favorites.some(x=>foodKey(x)===foodKey(value))?'Remove favourite':'Save as favourite',async()=>{
    try{const base=Object.fromEntries(new FormData(form));const result=await favorite({...base,source:value.source,barcode:value.barcode});if(alive()){state=result;draw();fav.textContent=fav.textContent==='Remove favourite'?'Save as favourite':'Remove favourite';status.textContent='Favourites updated.';}}
    catch(e){if(alive())entryError.textContent=e.message;}
   });
   actions.append(fav);
   if(id)actions.append(button('Remove entry',()=>step(node('p','Remove this food entry?'),primary('Remove',async()=>{if(await update(()=>remove(id),'Food entry removed.'))closeSheet();}),button('Keep it',()=>review(value,help,requiredBasis))),'quiet danger'));
   add(form,backArrow(button,chooser,'Back to add options'),
    help&&node('p',help,'muted'),value.source&&value.source!=='Manual'&&node('p',value.source,'eyebrow'),
    row('Food name',input('name',value.name,{required:true,maxLength:90})),
    row('Brand (optional)',input('brand',value.brand,{maxLength:70})),
    add(node('div',null,'loom-food-form-grid'),row('Nutrition shown',basis),qtyField,row('Meal',mealField),row('Date',date)),
    needsAmount&&node('p','You mentioned '+fmt(chatDraft.qty,2)+(chatDraft.qty===1?' portion':' portions')+'. Check the total amount on the label before logging.','muted'),
    node('p','Enter nutrients for the basis above, not the amount eaten. Missing values can be left blank.','muted'),
    numbers,info,entryError,actions);
   form.addEventListener('submit',async event=>{
    event.preventDefault();entryError.textContent='';
    const submit=actions.firstChild;submit.disabled=true;
    try{const payload=Object.fromEntries(new FormData(form));const next=await save({...payload,source:value.source,barcode:value.barcode},id);if(!alive())return;state=next;day=payload.day;screen='Log';draw();notice.textContent=id?'Food entry updated.':'Food logged.';closeSheet();}
    catch(e){if(alive())entryError.textContent=e.message;}
    finally{submit.disabled=false;}
   });
   step(form);
  }
  function match(x){
   if(!x)return;
   const usable=['100g','100ml'].includes(x.basis);
   const fields=usable?x:{...x,...Object.fromEntries(nutrients.map(([key])=>[key,null])),basis:null};
   review(fields,usable?'Check the package against these community-sourced values. Adjust the amount you ate and any numbers that differ.':'This product has no usable nutrition basis. Choose a basis from the package and enter its numbers.',!usable);
  }
  async function findBarcode(code){
   const mark=revision;
   if(!/^\d{8,14}$/.test(code)){status.textContent='Enter an 8–14 digit barcode from the package.';return;}
   controller?.abort();controller=new AbortController();const signal=controller.signal;
   status.textContent='Finding the product…';
   try{
    const x=await (await lookup()).lookupBarcode(code,{signal});
    if(!alive(mark)||signal.aborted)return;
    if(x)match(x);else review({barcode:code},'No match was found. You can add the product from its label.');
   }catch{if(alive(mark)&&!signal.aborted)status.textContent='Product lookup is unavailable. You can still scan the label or enter the food manually.';}
  }
  function search(){
   const q=Object.assign(node('input'),{type:'search',value:chatDraft?.query||'',placeholder:'e.g. plain yoghurt',required:true,minLength:2,maxLength:56,ariaLabel:'Product name'});
   const results=node('ul',null,'loom-food-results'),form=add(node('form',null,'loom-food-search'),q,Object.assign(primary('Search',()=>{}),{type:'submit'}));
   form.addEventListener('submit',async e=>{
    e.preventDefault();const mark=revision;controller?.abort();controller=new AbortController();const signal=controller.signal;
    results.replaceChildren();status.textContent='Searching…';
    try{
     const matches=await (await lookup()).searchProducts(q.value.trim(),{signal});
     if(!alive(mark)||signal.aborted)return;
     status.textContent=matches.length?'Choose a result to review.':'No results. Try a brand name or add the food manually.';
     results.replaceChildren(...matches.map(x=>add(node('li'),button(x.name+(x.brand?' · '+x.brand:''),()=>match(x)))));
    }catch{if(alive(mark)&&!signal.aborted)status.textContent='Search is unavailable. Manual entry still works.';}
   });
   step(backArrow(button,chooser,'Back to add options'),node('p','Product searches send only the search words to the public food database. Don’t include personal information.','muted'),form,results,button('Enter manually',()=>review(draftValues)));
  }
  async function imageResult(file,kind){
   if(!file)return;
   const mark=revision;
   status.textContent=kind==='barcode'?'Reading the barcode…':'Reading the label on this device…';
   try{
    const scan=await scanner();
    if(!alive(mark))return;
    if(kind==='barcode'){
     const code=await scan.scanBarcode(file);if(!alive(mark))return;
     if(code)await findBarcode(code);else status.textContent='No barcode found. Try a sharp photo or type the digits.';
    }else{
     const text=await scan.scanNutritionLabel(file);if(!alive(mark))return;
     const result=parseNutritionLabel(typeof text==='string'?text:text?.text);
     review({...result.values,basis:result.basis,source:'Nutrition label'},
      result.ambiguous?'The photo has multiple columns or units. I left the numbers blank so you can enter the correct column.':
      Object.keys(result.values).length?'Check these suggestions against the package.'+(result.servingSize?' The label lists '+fmt(result.servingSize.qty,2)+' '+result.servingSize.unit+' per serving.':''):'No numbers were readable. Enter them from the package.',
      !result.basis);
    }
   }catch{if(alive(mark))status.textContent='This photo could not be read. Try a clearer, close-up photo or enter the numbers manually.';}
  }
  async function pick(kind,source){
   const mark=revision;
   if(globalThis.LoomAndroid){
    try{const m=await scanner(),file=await m.pickFoodScanImage(source);if(alive(mark))await imageResult(file,kind);}
    catch{if(alive(mark))status.textContent='The Android photo picker is unavailable. You can enter it manually.';}
    return;
   }
   const file=Object.assign(node('input'),{type:'file',accept:'image/*',hidden:true});
   if(source==='camera')file.setAttribute('capture','environment');
   file.addEventListener('change',()=>{const blob=file.files?.[0];file.remove();if(alive(mark))void imageResult(blob,kind);},{once:true});
   file.addEventListener('cancel',()=>file.remove(),{once:true});wrap.append(file);file.click();
  }
  async function liveScan(){
   const mark=revision,video=Object.assign(node('video'),{muted:true,playsInline:true,className:'loom-food-video',ariaLabel:'Barcode camera preview'});
   status.before(video);
   try{
    const m=await scanner();
    if(!alive(mark))return;
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if(!alive(mark)){stream.getTracks().forEach(x=>x.stop());return;}
    cameraStream=stream;video.srcObject=stream;await video.play();status.textContent='Hold the barcode in view.';
    for(let attempt=0;attempt<60&&alive(mark)&&cameraStream===stream;attempt++){
     const code=await m.scanBarcode(video);
     if(!alive(mark))return;
     if(code){stream.getTracks().forEach(x=>x.stop());cameraStream=null;video.remove();await findBarcode(code);return;}
     await new Promise(resolve=>setTimeout(resolve,250));
    }
    if(alive(mark))status.textContent='No barcode found. Try a photo or enter it by hand.';
   }catch{if(alive(mark))status.textContent='Live scanning is unavailable. Try a photo or enter the number.';}
   finally{if(alive(mark)){cameraStream?.getTracks().forEach(x=>x.stop());cameraStream=null;video.remove();}}
  }
  function scanPanel(kind){
   const bar=kind==='barcode',code=Object.assign(node('input'),{type:'text',inputMode:'numeric',maxLength:14,required:true,ariaLabel:'Barcode digits'});
   const manual=add(node('form',null,'loom-food-search'),code,Object.assign(primary('Look up',()=>{}),{type:'submit'}));
   manual.addEventListener('submit',event=>{event.preventDefault();void findBarcode(code.value.trim());});
   const live=bar&&!globalThis.LoomAndroid&&navigator.mediaDevices?.getUserMedia&&button('Use live camera',event=>{const control=event.currentTarget;control.disabled=true;void liveScan().finally(()=>{control.disabled=false;});});
   step(backArrow(button,chooser,'Back to add options'),node('h3',bar?'Scan a package barcode':'Scan a nutrition label'),
    node('p',bar?'Keep the full barcode visible. If it is not in the database, you can still log the food.':'Use a sharp photo of the nutrition table. Review the results and choose the serving basis before logging.','muted'),
    add(node('div',null,'loom-food-actions'),live,primary('Take a photo',()=>pick(kind,'camera')),button('Choose photo',()=>pick(kind,'photo'))),
    bar&&manual,button('Enter manually',()=>review(draftValues)));
  }
  function chooser(){
   const samples=(title,items)=>items.length?add(node('section',null,'loom-food-quick'),node('h3',title),
    add(node('div',null,'loom-food-actions'),...items.slice(0,10).map(x=>button(x.name,()=>review({...x,day:draftDay,meal,qty:x.basis==='serving'?(chatDraft?.qty??1):100}))))):null;
   step(add(node('div',null,'loom-food-actions'),primary('Search products',search),button('Scan barcode',()=>scanPanel('barcode')),button('Scan label',()=>scanPanel('label')),button('Enter manually',()=>review(draftValues))),
    samples('Favourites',state.favorites),samples('Recent foods',recentFoods(state.entries)),
    add(node('p',null,'muted'),'Packaged-food data from ',Object.assign(node('a','Open Food Facts'),{href:'https://world.openfoodfacts.org/data',target:'_blank',rel:'noopener noreferrer'}),'. Photos are processed on this device.'));
  }
  openSheet('NUTRITION',id?'Edit food':'Add food',wrap);
  if(id)review(seed);
  else if(chatDraft)chatDraft.query?search():review(draftValues,'Review the calories and meal before saving.');
  else if(start==='barcode'||start==='label')scanPanel(start);else chooser();
  return {cancel,wrap};
 }
 if(!available)body.replaceChildren(card('loom-food-intro',node('h2','Food log hidden'),node('p','The tracker is unavailable in Discreet Home and sample journals.')));
 else{notice.textContent='Loading food log…';void update(read);}
 return {root,stop:()=>{stopped=true;stopEditor();},cancelScan:()=>stopEditor()};
}

