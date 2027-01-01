import {viewMotion} from './motion.js';
import {showShopping,shoppingBack} from './loom-shopping.js';
import {recentCheckIns,rememberCheckIn,clearCheckIns,transferCheckIns} from './loom-ember-history.js';
import {continueBooks} from './loom-book-model.js';
import {bookStorage} from './storage.js';
import {setFollowupsEnabled,topicFollowupsEnabled,topicFollowupsSupported} from './loom-casual-client.js';
import {emberMoodExpression,normalizeMood,listedMood} from './loom-moods.js';
import {createMoodPicker} from './loom-mood-picker.js';
import {mountMoodCard,sealSharedMood,openSharedMood} from './loom-shared-mood.js';
import {homePetsHistory} from './loom-home-pets.js';
import {mountLoomSettings} from './loom-settings.js';
import {buildPartnerToday,mountPartnerToday,projectPartnerNextDate,projectPartnerRecentMemory} from './loom-partner-today.js';
import {createPetSync} from './loom-streak-pets-sync.js';
import {batterySettingsTitle,batterySettingsControl} from './loom-android-battery.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {backgroundControls,mountAppearanceStudio} from './loom-background.js';
import {bookCard,mountDailyBook} from './loom-daily-book.js';
import {startWaterReminders} from './loom-water.js';
import {mountTools} from './loom-tools.js';
import {applyPetalCosmetics} from './loom-petal-store.js';
import {mountNightNowPlaying} from './loom-night-player-ui.js';
import {createSharedMarkerPublisher,readSharedMarkers} from './loom-shared-calendar.js';
import {createDailyInsightReminder} from './loom-daily-insight-reminder.js';
import {reminderBits,sharedCycleReminders} from './loom-log-reminders-model.js';
import {clearLogReminderSettings,createLogReminderSettings,logReminderSettings,syncLogReminders} from './loom-log-reminders.js';
import {sharedCalendarView,sharedCalendarWeek} from './loom-shared-calendar-ui.js';
import {partnerDateCalendar} from './loom-partner-dates-model.js';
import {partnerDailyInsight,renderDailyInsight} from './loom-daily-insight.js';
import {sealPigmentScore,openPigmentScore} from './loom-petal-pigments-pair.js';
import {mountDailyCouplesQuiz} from './loom-daily-couples-quiz.js';
import {createCouplesQuiz,closeOpenCouplesQuiz} from './loom-couples-quiz.js';
import {mountPartnerDates} from './loom-partner-dates.js';
import {makePartnerMemoryRuntime,mountPartnerMemories} from './loom-partner-memories.js';
import {showWishlist,wishlistBack} from './loom-wishlist.js';
import {createPartnerDatesClient,createWishlistClient,planHistory} from './loom-partner-dates-client.js';
import {createOwnerDateActions} from './loom-private-dates.js';
import {partnerDatesVisible,updatePartnerDates} from './loom-partner-dates-model.js';
import {getCode,parseCode,decryptUpdate} from './partner-crypto.js';
import {carryPartnerCheckIn,eraseSavedPlans,hasSavedPlans,prepareHistory,readHistory,verifyReconnection,savedHistorySlot,saveDisconnectedHistory} from './loom-partner-relink.js';
import {createPartnerMemoryStore,memoryScope} from './loom-partner-memory-store.js';
import {mountVelvetBud,velvetBudSource} from './mascot.js';
import {createPartnerPublisher,partnerSnapshot,publisherKey} from './partner-auto-sharing.js';
import {guide} from './guides.js';
import {knowledgeGuide,loadReadings} from './knowledge-library.js';
import {mountGuideLibrary} from './guide-library.js';
import {mountReadingDock} from './loom-reading-dock.js';
import {renderGuideReader} from './loom-guide-reader.js';
import {guideDiagram} from './loom-guide-diagrams.js';
import {guideDepth} from './loom-guide-depth.js';
import {attachGuideReading,getReadingHistory} from './loom-guide-progress.js';
import {datesAccess,decryptPartnerEnergy,encryptPartnerEnergy,partnerEnergyLevels} from './loom-partner-dates-client.js';
import {mountAskEmber} from './loom-ask-ember.js';
import {floralIcon,tabIcon,backArrow} from './floral-icons.js';
import {mountCompanionJournal} from './loom-companion-journal.js';
import {nativePartnerSupported,exchangeNativePartner} from './loom-partner-native.js';
import {createPartnerQrShare,createPartnerQrScanner} from './loom-partner-qr.js';
const readerKey='loom-partner-reader-v1';
const emberLocalKey='loom-local-ember-v1';
const localEmberSlot=()=>get(emberLocalKey)&&get(emberLocalKey)===savedHistorySlot('partner')?get(emberLocalKey):null;
const relay='/api/partner-share', production='https://loom.chaoticstudio.workers.dev/';
const stamp=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const remove=k=>{try{localStorage.removeItem(k)}catch{}};
function el(tag,text,cl){const x=document.createElement(tag);if(text)x.textContent=text;if(cl)x.className=cl;return x}
function add(x,...kids){x.append(...kids.filter(Boolean));return x}
function btn(text,run,cls='quiet'){const x=el('button',text,cls);x.type='button';x.onclick=run;return x}
const heading=(label,title,body)=>add(el('header',null,'title'),el('p',label,'eyebrow'),el('h1',title),body&&el('p',body,'muted'));
const panel=(title,...body)=>add(el('section',null,'panel'),el('h2',title),...body);
const label=(name,x)=>add(el('label',null,'field'),el('span',name),x);
const status=()=>{const n=el('p',null,'muted partner-status');n.setAttribute('role','status');return n};
async function exchange(action,p,fields={}){
 let status,data;
 const owner=(action.startsWith('wishlist-')||action.startsWith('book-')||action.startsWith('quiz-')||action.startsWith('pigment-')||action.startsWith('pets-')||action.startsWith('mood-'))?(p.owner||p.access):action==='read'?'':action==='energy-read'?(p.owner||p.access):(action.startsWith('shopping-')||action==='dates-read'||action==='dates-write'||action==='dates-markers-read'||action==='energy-write'||action==='energy-clear'?p.access:p.owner);
 if(window.LoomAndroid){
  ({status,data}=await exchangeNativePartner(action,p.slot,owner,fields.iv,fields.ciphertext,fields.resumeOnly===true));
 }else{
  const response=await fetch(relay,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   signal:AbortSignal.timeout(9000),headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action,slot:p.slot,...(owner?{owner}:{}),...fields})});
  status=response.status;
  if(response.ok&&response.headers.get('Content-Type')?.includes('application/json'))data=await response.json();
 }
 if(status===409&&action==='shopping-write')throw Object.assign(Error('Your partner updated the list. Reopen the item to try again.'),{code:'conflict'});
 if(status===412&&action.startsWith('shopping-'))throw Object.assign(Error('Ask your partner to open Shopping list first.'),{code:'not-ready'});
 if(status===412&&action.startsWith('wishlist-'))throw Object.assign(Error('Ask the person who created the connection to open Wishlist first.'),{code:'not-ready'});
 if(status===409&&action.startsWith('wishlist-'))throw Error('The wishlist changed or is full. Refresh before trying again.');
 if(status===412&&action.startsWith('pets-'))throw Object.assign(Error('Waiting for your partner to set up Streak Pets.'),{code:'not-ready'});
 if(status===412)throw Object.assign(Error('Ask your partner to open Partner dates in Tools to set it up.'),{code:'not-ready'});
 if(status===409&&action==='book-write')throw Error('The page changed. Reopen the book to check the latest version.');
 if(status===409&&action.startsWith('pigment-'))throw Object.assign(Error('A new palette is ready.'),{code:'day-changed'});
 if(status===409&&action.startsWith('quiz-'))throw Error('A new question is ready. Close the quiz and reopen it.');
 if(status===409)throw Error('Your partner just changed a date. Try again to save against the latest version.');
 if(status===404){const e=Error('This sharing code has expired or was turned off.');e.code='expired';throw e}
 if(status===429)throw Object.assign(Error('Too many requests. Please try again in a minute.'),{code:'rate-limited'});
 if(status<200||status>=300||!data)throw Error('Partner sharing is unavailable right now.');
 return data;
}
const copied=async(input,info)=>{
 try{if(window.LoomAndroid?.copyPartnerCode?.(input.value)!==true)await navigator.clipboard.writeText(input.value);info.textContent='Copied.'}
 catch{input.focus();input.select();info.textContent='Selected. Copy the code to share it.'}
};
const publisher=createPartnerPublisher({
 storage:{getItem:get,setItem:(...args)=>localStorage.setItem(...args),removeItem:(...args)=>localStorage.removeItem(...args)},
 exchange,
 withLock:fn=>navigator.locks?.request?navigator.locks.request('loom-partner-publisher-v2',fn):fn(),
 canWork:()=>!document.hidden&&!document.documentElement.hasAttribute('data-loom-partner')&&(!window.LoomAndroid||nativePartnerSupported()),
});
const markerPublisher=createSharedMarkerPublisher({
 getPair:()=>activePublisherPair(true),exchange,storage:localStorage,
 canWork:()=>!document.hidden&&!document.documentElement.hasAttribute('data-loom-partner')&&(!window.LoomAndroid||nativePartnerSupported()),
 withLock:fn=>navigator.locks?.request?navigator.locks.request('loom-partner-shared-markers-v1',fn):fn()
});
export const syncPartnerSharing=(data,force=false)=>publisher.queue(data,force).then(()=>markerPublisher.queue(data,{force}));
const calendarDisclosure='Linking shares period dates and sex logs from the last 90 days, estimated ovulation, and shared date plans with anyone linked by this code. New logs update while linked. New listed moods logged today are automatically shared while linked. Past moods, custom mood text and personal journals stay private.';
function startPartnerLink(data){
 const published=publisher.enable(data);
 return markerPublisher.set(true,data,{defer:true}).then(()=>published).then(()=>markerPublisher.queue(data,{force:true}));
}
const archiveNotice='Loom keeps an encrypted copy of the last dates, wishes and shopping lists synced on this device. When disconnecting, you can keep or erase that copy.';
async function reconnectMemories(side,previous,next){
 try{await continueBooks(bookStorage,side,previous.slot,next.slot)}
 catch{alert('Your books are still saved here. Find earlier entries in Past pages.')}

 if(side==='partner')try{carryPartnerCheckIn(previous,next);transferCheckIns(previous.slot,next.slot)}catch{alert('Loom could not carry over your private check-in on this device.')}
 const from=memoryScope(side,previous),to=memoryScope(side,next);
 discardQueuedMood(side);
 try{window.LoomAndroid?.setPartnerMemoryWidgetPhoto?.('')}catch{}
 try{
  if(get('loom-private-memory-hide-widget:'+from)==='on')localStorage.setItem('loom-private-memory-hide-widget:'+to,'on');
  await createPartnerMemoryStore().relink(from,to);
 }catch{alert('Your link changed, but Loom could not move your saved photos and clips. They remain in the previous connection on this device.')}
}
function previousPlans(getPair,includeCurrent){
 const box=el('details',null,'settings-details'),body=el('div',null,'stack');
 box.append(el('summary','Previous dates, wishes and shopping lists'),body);
 box.ontoggle=async()=>{
  body.replaceChildren();
  const pair=getPair();
  if(!box.open||!pair)return;
  body.append(el('p','Read-only copies on this device. These items won’t be sent again.','muted'));
  try{
   const history=await readHistory(pair,localStorage,includeCurrent);
   if(!box.open||!box.isConnected||getPair()?.slot!==pair.slot)return;
   if(!history.length)body.append(el('p','No previous plans saved here.','muted'));
   for(const {dates,wishes,shopping=[]} of history){
    if(shopping.length)body.append(el('p','See Shopping list → History for earlier purchases.','muted'));
    if(dates.length)body.append(el('h3','Dates'));
    for(const row of dates)body.append(add(el('div'),el('strong',row.title),el('p',[row.day,row.time,row.place,row.note].filter(Boolean).join(' · '),'muted')));
    if(wishes.length)body.append(el('h3','Wishlist'));
    for(const row of wishes)body.append(add(el('div'),el('strong',(row.done?'✓ ':'')+row.title),el('p',[row.category,row.note,row.link].filter(Boolean).join(' · '),'muted')));
   }
   body.style.overflowWrap='anywhere';
  }catch{body.append(el('p','Loom couldn’t open the local copies.','muted'))}
 };
 return box;
}
function reconnectForm(previous,ended){
 const form=el('form',null,'loom-partner-code-form'),input=el('input',null,'partner-code'),feedback=status();
 const submit=el('button','Reconnect with my partner','primary');
 Object.assign(input,{autocomplete:'off',spellcheck:false,autocapitalize:'none',maxLength:160,required:true,placeholder:'Paste the reconnect code'});
 form.append(el('p','If your link ended, ask your partner to choose Reconnect in Loom. A regular sharing code won’t reopen your previous connection. New mood labels logged today will be shared again.','muted'),label('Reconnect code',input),submit,feedback);
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  submit.disabled=true;feedback.textContent='Checking the new link…';
  try{
   if(!ended){
    try{await exchange('read',previous);throw Error('Your existing link is still active.')}
    catch(error){if(error.code!=='expired')throw error}
   }
   const next=await verifyReconnection(previous,input.value,exchange);
   const commit=await prepareHistory(previous,next);
   if(!form.isConnected||get(readerKey)!==getCode(previous))throw Error('The connection changed. Reopen Settings.');
   localStorage.setItem(readerKey,getCode(next));
   try{commit()}catch(error){localStorage.setItem(readerKey,getCode(previous));throw error}
   await reconnectMemories('partner',previous,next);
   location.reload();
  }catch(error){feedback.textContent=error.message;submit.disabled=false}
 };
 return form;
}
export function createPartnerJoinForm({onVerified}={}){
 const form=el('form',null,'loom-partner-code-form'),input=el('input',null,'partner-code'),feedback=status(),submit=el('button','Open partner view','primary');
 if(onVerified)submit.textContent='Verify partner code';
 input.autocomplete='off';input.spellcheck=false;input.autocapitalize='none';input.maxLength=80;input.required=true;input.placeholder='Paste your partner’s code';
 feedback.setAttribute('aria-live','polite');submit.type='submit';
 form.append(label('Partner code',input),createPartnerQrScanner(input,{confirmLabel:submit.textContent}),el('p','While linked, newly logged mood labels for today are automatically visible to each other. Past moods and personal notes stay private. '+archiveNotice,'muted'),submit,feedback);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(submit.disabled)return;
  const p=parseCode(input.value);
  if(!p){feedback.textContent='Paste the full Loom sharing code.';return}
  submit.disabled=true;feedback.textContent='Checking your code…';
  try{
   if(window.LoomAndroid&&!nativePartnerSupported())throw Error('Update Loom to connect from the Android app.');
   const response=await exchange('read',p);if(!form.isConnected)return;
   if(response.snapshot)await decryptUpdate(p,response.snapshot);
   if(!form.isConnected)return;
   const connect=()=>{localStorage.setItem(readerKey,getCode(p));remove(emberLocalKey)};
   if(onVerified)onVerified(connect);else{connect();location.reload();}
  }catch(error){if(form.isConnected)feedback.textContent=error.message}
  finally{submit.disabled=false}
 });
 return form;
}
export function mountWalkthroughPartnerShare(getData){
 const root=el('div',null,'loom-welcome-link-share'),feedback=status();
 let busy=false,active=true;
 const draw=state=>{
  if(!active)return;
  root.replaceChildren(el('p',calendarDisclosure,'loom-welcome-body'));
  if(window.LoomAndroid&&!nativePartnerSupported()){
   root.append(el('p','Update Loom to share a partner code from the Android app.','muted'));return;
  }
  const consent=markerPublisher.status();
  if(state.revoking){root.append(el('p','This link is disconnecting. Try again in Settings.','muted'));return;}
  if(state.canReconnect||state.invitation){
   root.append(el('p','Open Partner settings after setup to reconnect with your previous partner.','muted'));return;
  }
  if(state.code&&state.active&&consent.enabled){
   const code=Object.assign(el('input',null,'partner-code'),{value:state.code,readOnly:true,spellcheck:false,autocomplete:'off'});
   root.append(label('Your partner code',code),btn('Copy code',()=>copied(code,feedback),'primary'),createPartnerQrShare(code.value),
    el('p','Share privately. Anyone with this code can join until you disconnect or it expires after 14 days.','muted'),feedback);
   return;
  }
  const enable=btn(state.active?'Update and share code':'Create my partner code',async()=>{
   if(busy||!confirm(calendarDisclosure+' Continue?'))return;
   busy=true;feedback.textContent='Preparing your link…';draw(publisher.status());
   try{
    if(state.active)await markerPublisher.set(true,getData());
    else await startPartnerLink(getData());
    const after=publisher.status(),error=markerPublisher.status().error;
    feedback.textContent=error||(!after.code?'Could not prepare a code. Check your connection and try again.':'');
   }catch(error){feedback.textContent=error.message}
   finally{busy=false;draw(publisher.status())}
  },'primary');
  enable.disabled=busy;root.append(enable,feedback);
 };
 const unsubscribe=publisher.subscribe(draw);
 return {root,stop(){active=false;unsubscribe()}};
}
function calendarActions(getPair){
 const client=createPartnerDatesClient({getPair,exchange});
 return {read:client.read,pairScope:()=>getPair()?.slot||null,
  save:(value,id)=>client.change(rows=>updatePartnerDates(rows,value,id,()=>crypto.randomUUID())),
  remove:id=>client.change(rows=>rows.filter(item=>item.id!==id))};
}
function activePublisherPair(allowPending=false){
 const state=publisher.status();
 if(!state.active||state.revoking||!allowPending&&!state.code)return null;
 let saved;
 try{saved=JSON.parse(get(publisherKey))}catch{return null}
 const code=saved&&parseCode(state.code||getCode(saved));
 return code&&saved?.slot===code.slot?{...code,owner:saved.owner}:null;
}
export function dailyBookCard(role,openBook,compact=false){
 return bookCard({openBook,compact});
}
export function openShopping(role,reader){
 const getPair=role==='owner'?activePublisherPair:reader.live;
 const history=planHistory(role,getPair,role==='owner'?publisher.expired:reader.expired);
 showShopping({role,getPair,exchange,previous:()=>history('shopping',false)});
}
export function openSharedWishlist(role,onConnect,onPlan,reader){
 const getPair=role==='owner'?activePublisherPair:reader.live;
 const client=createWishlistClient({role,getPair,exchange});
 const history=planHistory(role,getPair,role==='owner'?publisher.expired:reader.expired);
 showWishlist({client,role,onConnect,onPlan,previousWishes:include=>history('wishes',include)});
}
export function mountDailyBookPage(role,options){
 const historySlot=(role==='owner'?publisher.expired():options.reader?.expired())?.slot||savedHistorySlot(role);
 return mountDailyBook({role,exchange,historySlot,getPair:role==='owner'?activePublisherPair:options.reader.live,...options});
}
// A pending record is created only by a disclosed current-day mood save/clear,
// never by reading the local journal. Pair scope prevents reuse across links.
const moodPair=role=>role==='owner'?activePublisherPair():parseCode(get(readerKey));
const moodPendingKey=role=>'loom-current-mood-pending-v1:'+role;
const moodFlushes=new Map(),moodRetries=new Map();
const moodPairAllowed=(role,settings)=>!settings?.demo&&!settings?.discreet&&(!window.LoomAndroid||nativePartnerSupported())?moodPair(role):null;
export const moodShareScope=(role,settings)=>moodPairAllowed(role,settings)?.slot||null;
const sameMoodPair=(a,b)=>Boolean(a&&b&&a.slot===b.slot&&a.key===b.key&&a.owner===b.owner);
const pendingMood=role=>{try{return JSON.parse(get(moodPendingKey(role)))}catch{return null}};
const clearPendingMood=(role,id)=>{if(pendingMood(role)?.id===id)remove(moodPendingKey(role))};
function discardQueuedMood(role){moodRetries.get(role)?.stop();moodRetries.delete(role);remove(moodPendingKey(role))}
async function moodAuth(pair,role){return role==='owner'?pair:{...pair,access:await datesAccess(pair)}}
async function flushMood(role,getPair){
 const key=moodPendingKey(role),previous=moodFlushes.get(key)||Promise.resolve();
 const task=previous.catch(()=>{}).then(async()=>{
  const item=pendingMood(role),pair=getPair();
  if(!item)return false;
  if(item.day!==stamp()||!pair||item.slot!==pair.slot){clearPendingMood(role,item.id);return false}
  if(navigator.onLine===false||document.hidden)return true;
  const mood=item.mood&&listedMood(item.mood);
  try{
   const packet=mood?await sealSharedMood(pair,role,item.day,mood):{},auth=await moodAuth(pair,role);
   if(!sameMoodPair(pair,getPair())||item.day!==stamp()||pendingMood(role)?.id!==item.id)return true;
   await exchange(mood?'mood-write':'mood-clear',auth,packet);
   clearPendingMood(role,item.id);return Boolean(pendingMood(role));
  }catch(error){if(error.code==='expired')clearPendingMood(role,item.id);throw error}
 });
 moodFlushes.set(key,task);try{return await task}finally{if(moodFlushes.get(key)===task)moodFlushes.delete(key)}
}
export function queueRoleMood({role,settings,scope,value,disclosed=false}){
 const getPair=()=>moodPairAllowed(role,settings()),pair=getPair();
 if(!pair||scope!==pair.slot||!disclosed)return false;
 try{localStorage.setItem(moodPendingKey(role),JSON.stringify({id:crypto.randomUUID(),slot:scope,day:stamp(),mood:listedMood(value)}))}catch{return false}
 moodRetries.get(role)?.stop();
 const sync=startPartnerForegroundSync(async()=>{
  if(!await flushMood(role,getPair)){sync.stop();if(moodRetries.get(role)===sync)moodRetries.delete(role)}
 },{minMs:8000,jitterMs:1000});
 moodRetries.set(role,sync);
 return true;
}
export function mountRoleMoodCard({role,settings={},readOwn,onLog,preview=false,getPair:providedPair}={}){
 if(settings.discreet||settings.demo){if(settings.discreet&&!settings.demo&&!preview)discardQueuedMood(role);return {root:null,refresh:()=>{},stop:()=>{}}}
 const getPair=providedPair||(()=>moodPairAllowed(role,settings));
 const pair=preview?null:getPair();
 let state=pair?'loading':'ready',mine=null,theirs=null,day=stamp(),disposed=false;
 const linked=()=>sameMoodPair(pair,getPair());
 let sync=null;
 const card=mountMoodCard({node:el,add,button:btn,onChoose:()=>{if(!disposed&&!settings.discreet)onLog?.()}});
 const refresh=()=>{
  const now=stamp();if(day!==now){day=now;mine=theirs=null}
  card.update({role,day,own:readOwn(),sharedOwn:mine,sharedOther:theirs,linked:!preview&&linked(),discreet:settings.discreet,
   status:preview?'ready':navigator.onLine===false?'offline':state});
 };
 async function read(){
  if(!linked()){state='expired';mine=theirs=null;refresh();sync?.stop();return}
  const readDay=stamp();
  try{
   await flushMood(role,getPair);
   const response=await exchange('mood-read',await moodAuth(pair,role));
   const [own,received]=await Promise.all([openSharedMood(pair,role,readDay,response.mine),openSharedMood(pair,role==='owner'?'partner':'owner',readDay,response.theirs)]);
   if(disposed||navigator.onLine===false)return;
   if(!linked()){state='expired';mine=theirs=null;refresh();sync?.stop();return}
   if(readDay!==stamp()){refresh();return}
   state='ready';day=readDay;mine=own;theirs=received;refresh();
  }catch(error){
   if(disposed)return;
   state=error.code==='expired'?'expired':'paused';mine=theirs=null;refresh();
   if(error.code==='expired'){sync?.stop();return}
   throw error;
  }
 }
 function onOffline(){state='offline';mine=theirs=null;refresh()}
 function onStorage(){if(!linked()){state='expired';mine=theirs=null;refresh();sync?.stop()}}
 if(pair&&!preview){
  sync=startPartnerForegroundSync(read,{canRun:()=>card.root.isConnected,minMs:12000,jitterMs:2000});
  window.addEventListener('offline',onOffline);window.addEventListener('storage',onStorage);
  queueMicrotask(sync.wake);
 }
 let roll;
 const rollover=()=>{const next=new Date();next.setHours(24,0,0,100);roll=setTimeout(()=>{refresh();sync?.wake();rollover()},Math.max(0,next-Date.now()))};
 rollover();refresh();
 return {root:card.root,refresh(){refresh();sync?.wake()},stop(){disposed=true;clearTimeout(roll);sync?.stop();window.removeEventListener('offline',onOffline);window.removeEventListener('storage',onStorage)}};
}
export const ownerPartnerMemoryPair=()=>activePublisherPair();
export const ownerMemoryHistorySlot=()=>publisher.status().hasOwner?null:publisher.expired()?.slot||savedHistorySlot('owner');
export function linkedStreakPets(role,settings){
 if(settings?.demo||settings?.discreet||window.LoomAndroid&&!nativePartnerSupported())return null;
 return createPetSync({role,getPair:role==='owner'?activePublisherPair:()=>parseCode(get(readerKey)),exchange});
}
export function linkedDailyQuiz(role,settings,p=activePublisherPair()){
 if(!p||settings?.demo||settings?.discreet)return null;
 async function authorized(){
  const current=role==='owner'?activePublisherPair():parseCode(get(readerKey));
  if(current?.slot!==p.slot||current?.key!==p.key)throw Error('Your partner link changed. Reopen the quiz.');
  return role==='owner'?current:{...current,access:await datesAccess(current)};
 }
 return mountDailyCouplesQuiz({pair:p,role,node:el,add,button:btn,
  read:async()=>exchange('quiz-read',await authorized()),
  submit:async(day,packet)=>exchange('quiz-submit',await authorized(),{iv:packet.iv,ciphertext:day+'.'+packet.ciphertext})});
}
export function linkedPigmentGame(role,settings){
 if(settings?.demo||settings?.discreet||window.LoomAndroid&&!nativePartnerSupported())return null;
 const getPair=role==='owner'?activePublisherPair:()=>parseCode(get(readerKey));
 const p=getPair();if(!p)return null;
 const stillLinked=()=>{const now=getPair();return now?.slot===p.slot&&now?.key===p.key;};
 async function auth(){
  if(!stillLinked())throw Object.assign(Error('This partner link changed.'),{code:'expired'});
  return role==='owner'?p:{...p,access:await datesAccess(p)};
 }
 async function unpack(state){
  if(!state.ready)return state;
  const other=role==='owner'?'partner':'owner';
  const [mine,theirs]=await Promise.all([openPigmentScore(p,state.day,role,state[role]),openPigmentScore(p,state.day,other,state[other])]);
  return {day:state.day,submitted:state.submitted,ready:true,mine,theirs};
 }
 return {scope:p.slot,role,stillLinked,read:async()=>unpack(await exchange('pigment-read',await auth())),
  submit:async(day,blends)=>{
   const packet=await sealPigmentScore(p,day,role,blends);
   return unpack(await exchange('pigment-submit',await auth(),{iv:packet.iv,ciphertext:day+'.'+packet.ciphertext}));
  }};
}
function energyCard(mine,theirs,action){
 const tile=(key,title,value)=>add(el('div',null,'partner-energy-value'),el('span',title,'eyebrow'),
  Object.assign(el('strong',value||(key==='mine'?'Not logged':'Not shared')),{id:'partner-energy-'+key}));
 return add(el('section',null,'panel partner-energy-card'),el('h2','Energy today'),
  add(el('div',null,'partner-energy-grid'),tile('mine','Your energy',mine),tile('theirs',"Your partner's energy",theirs)),action);
}
export function ownerEnergyInsights(settings,mine,registerStop=()=>{}){
 const pair=activePublisherPair();
 if(!pair||settings?.demo||settings?.discreet)return null;
 const card=energyCard(mine,null);
 const value=card.querySelector('#partner-energy-theirs');value.textContent='Checking…';
 const stillLinked=()=>{const current=activePublisherPair();return current?.slot===pair.slot&&current?.key===pair.key};
 const sync=startPartnerForegroundSync(async()=>{
  if(!stillLinked()){value.textContent='Link expired';sync.stop();return}
  try{
   const energy=await decryptPartnerEnergy(pair,(await exchange('energy-read',pair)).energy,stamp());
   if(card.isConnected)value.textContent=stillLinked()?(energy||'Not shared'):'Link expired';
  }catch(error){
   if(card.isConnected)value.textContent=error.code==='expired'||!stillLinked()?'Link expired':'Updates paused';
   if(error.code==='expired'){sync.stop();return}
   throw error;
  }
 },{canRun:()=>card.isConnected});
 registerStop(sync.stop);
 // The card is appended synchronously by the caller.
 queueMicrotask(sync.wake);
 return card;
}
export function ownerPartnerDates(getSettings){
 const allowed=()=>partnerDatesVisible(getSettings());
 const pair=()=>allowed()?activePublisherPair():null;
 const history=planHistory('owner',pair,publisher.expired);
 return {...createOwnerDateActions({allowed,getLink:()=>pair()?.slot||null,shared:calendarActions(pair),
  storage:{getItem:get,setItem:(...args)=>localStorage.setItem(...args)}}),
  savedDates:include=>allowed()?history('dates',include):Promise.resolve([])};
}
export function mountPartnerSettings(main,{goBack,getData,onPreview}={}){
 const root=add(el('div',null,'loom-partner-view'),backArrow(btn,goBack,'Back to Settings'),
  heading('YOUR CHOICE','Partner sharing','Link with a partner to share your calendar. New current mood labels share automatically while linked. Your personal journal, past moods, custom mood text, memory and pills stay private. Share daily notepad pages separately.'));
 main.append(root);
 if(onPreview)root.append(panel('Try partner view',el('p',"See a sample update and try the partner's private notebook. No code or real records are used.",'muted'),previewToggle(false,onPreview)));
 if(window.LoomAndroid&&!nativePartnerSupported()){
  root.append(panel('Open Loom in your browser',el('p','This version of the Android app does not support partner sharing. Use Loom web or update the app.','muted'),
   btn('Open Loom web',()=>window.LoomAndroid.openSource(production),'primary')));return;
 }
 const calendarBox=el('div',null,'stack'),calendarStatus=status();

 let calendarBusy=false;
 async function confirmCalendarUpgrade(){
  if(calendarBusy||!confirm(calendarDisclosure+' Continue with this partner link?'))return;
  calendarBusy=true;drawCalendarConsent(publisher.status(),getData?.());
  try{await markerPublisher.set(true,getData?.());}
  catch(error){calendarStatus.textContent=error.message}
  finally{calendarBusy=false;drawCalendarConsent(publisher.status(),getData?.())}
 }
 function drawCalendarConsent(state,data){
  const {enabled,clearing,error}=markerPublisher.status();
  calendarBox.replaceChildren(el('p','Share period dates, estimated ovulation and sex logs with your linked partner. Only newly logged current mood labels are shared; past moods, custom mood text, journals and other private logs stay on this side.','muted'));
  if(!state.active||!state.code||state.revoking||data?.settings?.demo){
   calendarBox.append(el('p','The calendar is included when you link with a partner.','muted'));return;
  }
  calendarStatus.textContent=error||(enabled?'Included in your partner link. Disconnect to stop sharing.':'Confirm the expanded calendar to update this existing link.');
  if(!enabled&&!clearing){
   const confirmUpdate=btn('Update partner link',confirmCalendarUpgrade,'primary');
   confirmUpdate.disabled=calendarBusy;calendarBox.append(confirmUpdate);
  }
  calendarBox.append(calendarStatus);
 }
 const info=status(), shareBox=el('div'), consentBox=el('div',null,'stack');
 const act=fn=>{
  try{fn()}catch{info.textContent='This device could not save the sharing setting. No new information was shared.'}
 };
 let unsubscribe=()=>{};
 const update=state=>{
  if(!root.isConnected){unsubscribe();return}
  const focus=root.contains(document.activeElement)?document.activeElement?.dataset?.partnerControl:null;
  const data=getData?.();drawCalendarConsent(state,data);
  const display=el('div',null,'stack');
  const intro=el('p','Loom adds a current cycle update when you log changes and while the app is open. Your cycle dates or energy will never be predicted.','muted');
  if(data?.settings?.demo){
   consentBox.replaceChildren(el('p','Exit sample mode to manage real sharing. Nothing from this sample is shared.','muted'));shareBox.replaceChildren();return;
  }
  const title=state.canReconnect?'Your partner link ended':state.active?'Cycle sharing is on':'Cycle sharing is off';
  const turningOff=btn(state.revoking?'Retry disconnecting':'Disconnect partner link',async()=>{
   if(!state.revoking&&!confirm('Disconnect this partner link? Your partner will lose access through this code. Synced dates, wishes and shopping lists stay on this device until you erase them in Settings.'))return;
   const pair=activePublisherPair(true);
   if(pair)try{
    await saveDisconnectedHistory(pair,()=>activePublisherPair(true)?.slot===pair.slot);
   }catch{
    if(activePublisherPair(true)?.slot!==pair.slot||!confirm('Could not keep a local copy. Disconnect and erase saved dates, wishes and shopping lists anyway?'))return;
    eraseSavedPlans('owner',pair.slot);
   }
   try{window.LoomAndroid?.setPartnerMemoryWidgetPhoto?.('')}catch{}
   discardQueuedMood('owner');act(()=>publisher.disable(getData?.(),{keepLocal:true}));
  });
  const previouslyAllowed=state.hasOwner&&!state.active&&!state.revoking;
  const primary=btn(previouslyAllowed?'Restore partner link':'Link and share calendar',()=>{
   if(!confirm(calendarDisclosure+' You can disconnect at any time.'))return;
   act(()=>{void startPartnerLink(getData?.()).catch(error=>{calendarStatus.textContent=error.message})});
  },'primary');
  const next=state.active||state.revoking?turningOff:primary;
  display.append(el('h3',title));
  if(state.canReconnect){
   const renew=btn('Reconnect with the same partner',async()=>{
    if(renew.disabled||!confirm(calendarDisclosure+' Create a reconnect code for the same partner?'))return;
    renew.disabled=true;info.textContent='Preparing a new link…';
    try{
     const current=getData();
     let renewedSlot;
     await publisher.reconnect(current,async(previous,next)=>{
      renewedSlot=next.slot;
      try{await markerPublisher.set(true,current,{defer:true})}
      finally{await reconnectMemories('owner',previous,next)}
     });
     if(activePublisherPair()?.slot===renewedSlot)await markerPublisher.queue(getData(),{force:true});
    }catch{info.textContent='Couldn’t reconnect. Check your connection and device storage, then try again.'}
    finally{renew.disabled=false}
   },'primary');
   display.append(el('p','Keep your saved memories and previous plans on this device. Your partner needs the device with your old link.','muted'),renew,
    btn('Keep history and end link',async()=>{
     const pair=publisher.expired();
     if(!pair||!confirm('Keep saved dates, wishes and shopping lists on this device and remove the old link?'))return;
     try{
      await saveDisconnectedHistory(pair,()=>publisher.expired()?.slot===pair.slot);
      publisher.disable(getData(),{keepLocal:true});
     }catch{info.textContent='Could not save your local history. Check device storage.'}
    }),
    btn('Forget previous link',()=>{
     if(confirm('Forget this link and clear saved copies of your shared dates, wishes and shopping lists? You’ll need a new link to share again.'))act(()=>{
      eraseSavedPlans('owner',publisher.expired().slot);publisher.disable(getData(),{keepLocal:true});
     });
    }),previousPlans(publisher.expired,true));
  }else display.append(intro,next);
  if(state.active)display.append(previousPlans(()=>activePublisherPair(true),false));
  if(!state.hasOwner&&!state.canReconnect&&hasSavedPlans('owner')){
   display.append(el('p','Your saved dates, wishes and shopping lists are available in Dates and Wishlist. Shared pages are in your notebook.','muted'),
    btn('Erase saved dates, wishes and shopping lists',()=>{
     if(confirm('Erase saved shared dates, wishes and shopping lists on this device? Your journal stays on this device.')){
      eraseSavedPlans('owner',savedHistorySlot('owner'));update(publisher.status());
     }
    },'danger'));
  }
  display.append(el('p',archiveNotice,'muted'));
  if(previouslyAllowed){display.append(el('p','Existing and restored codes do not turn on automatic sharing.','muted'),turningOff)}
  if(state.active){
   const energy=el('input');energy.type='checkbox';energy.checked=state.energy;energy.dataset.partnerControl='energy';
   energy.onchange=()=>act(()=>publisher.changeEnergy(getData?.(),energy.checked));
   const snapshot=partnerSnapshot(data,state.energy);
   const todayText=[snapshot?.cycleDay&&('Cycle day '+snapshot.cycleDay),snapshot?.stage==='period-recorded'&&'Period recorded',snapshot?.energy&&('Energy: '+snapshot.energy.toLowerCase())].filter(Boolean).join(' · ');
   display.append(label('Also share my logged energy today',energy),el('p',todayText||'No cycle or energy update to show today.','muted'));
  }
  consentBox.replaceChildren(display);info.textContent=state.message;
  if(focus==='energy')consentBox.querySelector('[data-partner-control=energy]')?.focus({preventScroll:true});
  shareBox.replaceChildren();
  if(state.code&&!state.revoking){
   const code=el('input',null,'partner-code');code.readOnly=true;code.value=state.code;code.spellcheck=false;code.autocomplete='off';
   if(state.invitation){
    code.value=state.invitation;
    shareBox.append(panel('Your reconnect code',el('p','Send this privately to the same partner. They can paste it in Settings under Partner connection on their previous device. The new link lasts 14 days.','muted'),
     label('Reconnect code',code),btn('Copy reconnect code',()=>copied(code,info),'primary')));
   }else shareBox.append(panel('Your partner code',el('p','Share privately. Anyone with this code can read your shared updates until you turn it off or it expires after 14 days.','muted'),
    label('Sharing code',code),btn('Copy code',()=>copied(code,info)),createPartnerQrShare(code.value)));
  }
 };
 const join=createPartnerJoinForm();
 if(!getData?.()?.settings?.demo&&savedHistorySlot('partner'))root.append(panel('Ember on this device',el('p','Open your local Ember history without linking.','muted'),btn('Open Ember',()=>{
  localStorage.setItem(emberLocalKey,savedHistorySlot('partner'));location.reload();
 })));
 root.append(panel('Automatic cycle updates',consentBox,info),shareBox,panel('Shared calendar',calendarBox),
  panel('Have a code from your partner?',el('p','Opening partner view keeps your own companion journal separate.','muted'),join));
 unsubscribe=publisher.subscribe(update);
 return unsubscribe;
}
export function isPartnerView(){return Boolean((!window.LoomAndroid||nativePartnerSupported())&&(parseCode(get(readerKey))||localEmberSlot()))}
function previewToggle(active,run){
 const b=btn('Preview partner mode',run,'quiet partner-preview-toggle');
 b.setAttribute('role','switch');b.setAttribute('aria-checked',String(active));return b;
}
export function mountPartnerView({main,tabs,preview=false,onExit,makeConnectionBackup,personalTools,makeUpdateControls,makeScreenshotControls,connectAi}){
 const linked=preview?null:parseCode(get(readerKey));
 const localOnly=!preview&&!linked&&Boolean(localEmberSlot());
 const p=localOnly?{slot:localEmberSlot()}:linked;if(!preview&&!p)return false;
 delete tabs.dataset.storeNav;document.documentElement.dataset.loomPartner=preview?'preview':'true';tabs.hidden=false;tabs.inert=false;
 const previousLogReminder=window.loomOpenLogReminder;
 const previousBack=window.loomBack,previousDailyInsight=window.loomOpenDailyInsight,previousMemories=window.loomOpenPartnerMemories,previousNight=window.loomOpenNightSounds;
 let page='Today',snapshot=preview?{v:2,day:stamp(),cycleDay:2,stage:'period-recorded',energy:'Low'}:null,
  msg='Checking for a shared update.',generation=0,busy=false,darkMode=(preview?null:get('loom-partner-theme'))||'system';
 let canLeaveJournal=()=>true,stopCalendar=()=>{},backCalendar=()=>false,stopNavBud=()=>{};
 const moodKey=preview?null:'loom-partner-private-mood:'+p?.slot;
 let moodEntry=null;
 if(!preview)try{moodEntry=JSON.parse(get(moodKey))}catch{}
 const readOwnMood=()=>moodEntry?.day===stamp()&&(normalizeMood(moodEntry.mood)||['Sleepy','Low energy'].includes(moodEntry.mood))?moodEntry.mood:null;
 const reducedMotion=()=>document.documentElement.dataset.reduced==='true';
 const attachBud=(stage,compact=false)=>mountVelvetBud(stage,()=>emberMoodExpression(readOwnMood()),reducedMotion,{compact});
 let sharedRows=preview?[[stamp(),['period']]]:null,sharedPlans=partnerDateCalendar([]),calendarDay=null;
 function selectSharedDay(day){
  const focus=document.activeElement,arrow=focus?.dataset?.monthArrow;
  calendarDay=day;render();
  root.querySelector(arrow?'[data-month-arrow="'+arrow+'"]':'.partner-shared-calendar [data-date="'+day+'"]')?.focus({preventScroll:true});
 }
 let sharedSync=null,sharedDirty=false,linkEnded=localOnly,connectionState=preview?'preview':localOnly?'revoked':'loading',pendingReminder=null;
 let latestPlan=null,latestMemory=null,todayPanel=null,pairMoodPanel=null,dateInviteId=null;
 const stillLinked=()=>{const current=parseCode(get(readerKey));return current?.slot===p?.slot&&current?.key===p?.key};
 const reader={live:()=>!preview&&!linkEnded&&stillLinked()?p:null,expired:()=>linkEnded&&stillLinked()?p:null};
 const tracker=createOwnerDateActions({getLink:()=>reader.live()?.slot,shared:calendarActions(reader.live),
  allowed:()=>!preview&&!devicePrefs.discreet,
  storage:{getItem:key=>get('partner:'+key),setItem:(key,value)=>localStorage.setItem('partner:'+key,value)}});
 const memoryRuntime=preview?null:makePartnerMemoryRuntime({role:'partner',getPair:reader.live,
  getHistorySlot:()=>localOnly?(!get(readerKey)&&localEmberSlot()===p.slot?p.slot:null):reader.expired()?.slot});
 let memoryView=null,launchMemoryDestination=null,stopTools=()=>{},foodTrends=false,foodReturn='Tools';
 const subpages=['PartnerDates','Memories','NightSounds','Nutrition','Settings','HomePets','DailyBook','Appearance'];
 let nestRoute=null,nestInitial='habitat',nestBack=()=>false,bookRoute=null,bookMode='shared';
 const openWishlist=()=>openSharedWishlist('partner',()=>switchPage('Settings'),draft=>{dateDraft=draft;switchPage('PartnerDates')},reader);
 const openBook=mode=>{
  if(!personalTools||preview||devicePrefs.discreet||page==='DailyBook'||page==='Journal'&&!canLeaveJournal())return false;
  const from=page;bookMode=mode;bookRoute=homePetsHistory(()=>{if(page==='DailyBook')switchPage(from,true)});
  switchPage('DailyBook',true);return true;
 };
 const openNest=(initial='habitat')=>{
  if(!personalTools||page==='HomePets')return Boolean(personalTools);
  if(page==='Journal'&&!canLeaveJournal())return false;
  const from=page;nestInitial=initial;if(shortcut.open)shortcut.close();personalTools.closeSheet();
  nestRoute=homePetsHistory(()=>{if(page==='HomePets')switchPage(from,true)});
  switchPage('HomePets',true);return page==='HomePets';
 };
 const openHomeFromWidget=()=>openNest();
 if(personalTools)window.loomOpenPartnerNest=openHomeFromWidget;
 const oldReduced=document.documentElement.dataset.reduced,oldDir=document.documentElement.dir;
 const devicePrefs={reduced:false,rtl:false,discreet:false};
 if(!preview)try{const saved=JSON.parse(get('loom-partner-preferences-v1')||'{}');for(const key of Object.keys(devicePrefs))devicePrefs[key]=saved?.[key]===true;}catch{}
 const reminderSharedCycle=()=>connectionState==='ready'&&!linkEnded&&stillLinked()?sharedCycleReminders(snapshot,sharedRows,stamp()):{};
 const reconcileLogReminders=()=>preview||typeof window.LoomAndroid?.syncLogReminders!=='function'?'unavailable':
  syncLogReminders('partner',{paused:devicePrefs.discreet,moodLogged:Boolean(readOwnMood()),gamePlayed:personalTools?.gamePlayed(),
   cycle:logReminderSettings('partner').cycle?reminderSharedCycle():{}});
 if(!preview&&personalTools)startWaterReminders('partner',()=>devicePrefs.discreet,personalTools.toast);
 function applyDevicePrefs(){if(!preview)window.dispatchEvent(new Event('loom:water-settings'));document.documentElement.dataset.reduced=String(devicePrefs.reduced);document.documentElement.dir=devicePrefs.rtl?'rtl':'ltr';}
 if(personalTools)applyDevicePrefs();
 const openNutrition=(from='Tools')=>{foodTrends=from==='Insights';foodReturn=from;switchPage('Nutrition')};
 const goTools=()=>switchPage('Tools');
 const openNight=()=>{
  if(!personalTools)return false;
  if(page==='NightSounds')return true;
  if(shortcut.open)shortcut.close();
  switchPage('NightSounds');return page==='NightSounds';
 };
 if(personalTools){
  window.loomOpenNightSounds=openNight;
  applyPetalCosmetics({},document.documentElement,personalTools.storage);
 }
 const switchPage=(name,guarded=false)=>{
  if(page===name||!guarded&&page==='Journal'&&!canLeaveJournal())return;
  if(page==='GuideReader'){guideCleanup();guideCleanup=()=>{}}
  if(page==='HomePets'){nestRoute?.stop();nestRoute=null;}if(page==='DailyBook'){bookRoute?.stop();bookRoute=null;}
  const direction=(order().indexOf(name)-order().indexOf(page))||1;
  personalTools?.closeSheet();page=name;render();
  viewMotion(main,(document.documentElement.dir==='rtl'?-1:1)*direction,tabs.querySelector('[aria-current=page] .tab-glyph'));
  sharedSync?.wake();if(name!=='GuideReader'){main.focus({preventScroll:true});window.scrollTo(0,0);}
 };
 let activeGuide=null,guideCleanup=()=>{};
 const guideState={};
 const guideKey='loom-partner-bookmarks-v1';
 let bookmarks=[];
 if(!preview)try{const saved=JSON.parse(get(guideKey)||'[]');if(Array.isArray(saved))bookmarks=saved.filter(x=>typeof x==='string').slice(0,200)}catch{}
 const readingStore=preview?{getItem:()=>null,setItem:()=>{}}:{getItem:key=>get('partner:'+key),setItem:(key,v)=>localStorage.setItem('partner:'+key,v)};
 function readGuide(id){
  const entry=guide(id)||knowledgeGuide(id);if(!entry)return;
  activeGuide=entry;switchPage('GuideReader');
 }
 const exitPreview=()=>{if(page!=='Journal'||canLeaveJournal())onExit?.()};
 const device=matchMedia('(prefers-color-scheme: dark)');
 function theme(){
  const dark=darkMode==='dark'||darkMode==='system'&&(window.LoomAndroid?.systemDark?.()??device.matches);
  document.documentElement.dataset.theme=dark?'dark':'light';if(!preview)window.LoomAndroid?.setDarkTheme?.(dark);
 }
 device.addEventListener('change',theme);theme();
 const root=el('div',null,'loom-partner-view');
 const desktop=matchMedia('(min-width:900px)'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const mascot=velvetBudSource;
 let dateDraft=null;
 const energyKey='loom-partner-energy-v1:'+p?.slot;
 let previewEnergy=null,disposed=false,energyRevision=0,energyWriting=false,ownEnergyRead=null;
 function remember(day,key,value){
  if(!preview&&p?.slot)try{rememberCheckIn(p.slot,day,key,value)}catch{}
 }
 function cacheOwnEnergy(day,value){
  remember(day,'energy',value);
  try{if(value)localStorage.setItem(energyKey,JSON.stringify({day,energy:value}));else remove(energyKey)}catch{}
 }
 function readOwnEnergy(){
  if(preview)return previewEnergy;
  try{const saved=JSON.parse(get(energyKey));return saved?.day===stamp()&&partnerEnergyLevels.includes(saved.energy)?saved.energy:null}catch{return null}
 }
 const privateEnergy=()=>{try{return !preview&&JSON.parse(get(energyKey))?.private===true&&!!readOwnEnergy()}catch{return false}};
 const energyDialog=el('dialog',null,'partner-energy-editor');
 energyDialog.setAttribute('aria-labelledby','partner-energy-editor-title');
 document.body.append(energyDialog);
 function ownEnergyHint(){
  if(preview||linkEnded)return 'Not logged';
  if(ownEnergyRead?.day===stamp())return ownEnergyRead.ok?'Not logged':'Sync paused';
  return navigator.onLine===false||connectionState==='offline'||connectionState==='paused'?'Sync paused':'Checking…';
 }
 function openEnergy(){
  if(energyDialog.open)return;
  const localSave=linkEnded||devicePrefs.discreet||navigator.onLine===false;
  const initial=readOwnEnergy(),form=el('form'),caption=Object.assign(el('h2','Your energy'),{id:'partner-energy-editor-title'});
  const row=el('fieldset');row.append(el('legend','How is your energy today?'));
  for(const value of partnerEnergyLevels){
   const radio=Object.assign(el('input'),{type:'radio',name:'partner-energy',value,checked:value===initial,required:true});
   row.append(add(el('label',null,'choice'),radio,el('span',value)));
  }
  const feedback=status();
  const cancel=btn('Cancel',()=>energyDialog.close());
  const save=Object.assign(btn(preview?'Save sample':localSave?'Save privately':'Save and share',()=>{},'primary'),{type:'submit'});
  const clear=initial?btn('Remove today’s energy',()=>void commit(null)):null;
  let pending=false;
  async function commit(value){
   if(pending||value!==null&&!partnerEnergyLevels.includes(value))return;
   pending=true;for(const control of form.elements)control.disabled=true;
   feedback.textContent=preview||localSave?'Saving…':'Updating your shared energy…';
   const day=stamp();
   try{
    if(preview)previewEnergy=value;
    else if(localSave){
     if(disposed) return;
     if(value)localStorage.setItem(energyKey,JSON.stringify({day,energy:value,private:true}));
     else localStorage.removeItem(energyKey);
     remember(day,'energy',value);energyRevision++;
    }
    else if(linkEnded||devicePrefs.discreet)throw Error('Sharing changed. Reopen energy to save privately.');
    else {
     const blob=value?await encryptPartnerEnergy(p,day,value):{};
     if(disposed||!stillLinked())throw Error('Your partner link changed.');
     energyWriting=true;energyRevision++;
     await exchange(value?'energy-write':'energy-clear',{...p,access:await datesAccess(p)},blob);
     if(!disposed&&stillLinked())cacheOwnEnergy(day,value);
     if(value)void personalTools?.stamp();
    }
    energyDialog.close();if(!disposed)render();
   }catch(error){feedback.textContent=error.message}
   finally{
    if(energyWriting){energyRevision++;energyWriting=false;sharedSync?.wake();}
    pending=false;for(const control of form.elements)control.disabled=false;
   }
  }
  form.addEventListener('submit',event=>{event.preventDefault();void commit(new FormData(form).get('partner-energy'))});
  energyDialog.oncancel=event=>{if(pending)event.preventDefault()};
  energyDialog.replaceChildren(add(form,caption,row,
   el('p',preview?'Sample only. Nothing is shared.':localSave?'Saved only on this device. This does not change any energy level already shared.':'Shares only this energy level for today. Past moods, custom mood text and journal stay private.','muted'),
   feedback,add(el('div',null,'toolbar'),cancel,save,clear)));
  energyDialog.showModal();
 }
 let releaseMoodArt=()=>{};
 const moodDialog=el('dialog',null,'partner-energy-editor');
 moodDialog.setAttribute('aria-labelledby','partner-mood-title');
 document.body.append(moodDialog);
 function refreshOwnExpression(){
  for(const stage of main.querySelectorAll('.ember-today-avatar,.partner-float-stage'))stage.dispatchEvent(new Event('loom:mascot-update'));
  tabs.querySelector('.loom-center-hit')?.dispatchEvent(new Event('loom:mascot-update'));
 }
 // With reduced motion there is no render loop to pick up the local date rolling over.
 let moodRollover;
 function scheduleMoodRollover(){
  const tomorrow=new Date();tomorrow.setHours(24,0,0,30);
  moodRollover=setTimeout(()=>{
   refreshOwnExpression();pairMoodPanel?.refresh();
   if(page==='Today')todayPanel?.update(todayModel());
   if(page==='Insights'){sharedDirty=true;reconcileSharedView();}
   scheduleMoodRollover();
  },Math.max(0,tomorrow-Date.now()));
 }
 scheduleMoodRollover();
 function openMood(opener=document.activeElement,suggested){
  if(moodDialog.open)return;
  const initial=readOwnMood();
  const scope=preview||linkEnded?null:moodShareScope('partner',devicePrefs);
  const title=Object.assign(el('h2','Your mood'),{id:'partner-mood-title'});
  const save=el('button','Save mood','primary');save.type='submit';
  const picker=createMoodPicker({node:el,initial:normalizeMood(suggested)??initial,onChange:value=>{save.disabled=!value}});
  save.disabled=!picker.value;
  const feedback=status();
  const commit=value=>{
   if(value!==null){value=normalizeMood(value);if(!value)return}
   const entry=value&&{day:stamp(),mood:value};
   try{
    if(!preview){
     if(entry)localStorage.setItem(moodKey,JSON.stringify(entry));
     else localStorage.removeItem(moodKey);
    }
    moodEntry=entry;remember(stamp(),'mood',value);
    if(!preview&&!linkEnded&&scope)queueRoleMood({role:'partner',settings:()=>devicePrefs,scope,value,disclosed:true});
   }catch{feedback.textContent='Couldn’t save your mood on this device.';return}
   moodDialog.close();
   reconcileLogReminders();
   refreshOwnExpression();pairMoodPanel?.refresh();
   if(opener?.isConnected)opener.focus({preventScroll:true});
  };
  const form=add(el('form',null,'ember-mood-form'),title,picker.element,el('p',scope?'Today’s listed mood shares automatically with your linked partner. Custom mood text stays private.':'This changes Ember’s expression for today. Your mood stays on this device.','muted'),
   feedback,add(el('div',null,'toolbar'),btn('Cancel',()=>moodDialog.close()),initial&&btn('Clear mood',()=>commit(null)),save));
  form.onsubmit=event=>{event.preventDefault();if(picker.value)commit(picker.value);};
  moodDialog.replaceChildren(form);
  releaseMoodArt();
  const stops=[];
  for(const chip of picker.element.querySelectorAll(':scope > .loom-mood-quick [data-mood]')){
   const art=add(el('span',null,'partner-bud-stage mood-flower'),avatar(),budCanvas());
   art.setAttribute('aria-hidden','true');chip.prepend(art);
   stops.push(mountVelvetBud(art,()=>emberMoodExpression(chip.dataset.mood),()=>true,{compact:true}));
  }
  releaseMoodArt=()=>{for(const stop of stops.splice(0))stop()};
  moodDialog.addEventListener('close',releaseMoodArt,{once:true});
  moodDialog.showModal();
 }
 const {dialog:shortcut,open:openShortcuts,clearShared:clearEmberContext}=mountAskEmber({node:el,add,button:btn,avatar:mascot,preview,
  connectAi,allowAi:()=>!devicePrefs.discreet,
  saveDatePlan:!preview?async record=>{const entries=await tracker.save(record);sharedPlans=partnerDateCalendar(entries);latestPlan=projectPartnerNextDate(entries,stamp());todayPanel?.update(todayModel());}:null,
  readContext:()=>{
   const current=!devicePrefs.discreet&&(connectionState==='ready'||preview)&&snapshot?.day===stamp()?snapshot:null;
   return {mine:readOwnEnergy(),theirs:current?.energy,period:current?.stage==='period-recorded',cycleDay:current?.cycleDay,
    tip:partnerDailyInsight(current,current?sharedRows:null,stamp())?.action};
  },onAction:(name,detail)=>{
   if(page==='Journal'&&name!==page&&!canLeaveJournal())return false;
   if(name==='energy'){shortcut.close();openEnergy();return true}
   if(name==='mood'){shortcut.close();openMood(undefined,detail);return true}
   if(name==='guide'){readGuide(detail);return true}
   if(name==='plan'||name==='log'){dateDraft={planning:name==='plan',day:stamp()};switchPage('PartnerDates',true);return true}
   switchPage(name,true);return true;
  }});
 document.body.append(shortcut);
 const floating=btn('',event=>openShortcuts(event.currentTarget,page==='Today'?todayModel().askContext:undefined),'partner-loom-float');
 floating.setAttribute('aria-label','Ask Ember');floating.setAttribute('aria-haspopup','dialog');
 const avatar=()=>Object.assign(el('img',null,'loom-center-art'),{src:mascot,alt:'',width:144,height:144,draggable:false});
 const budCanvas=(className='')=>Object.assign(el('canvas',null,className),{width:256,height:256,hidden:true});
 const order=()=>desktop.matches?['Today','Insights','Guides','Journal','Tools']:['Insights','Guides','Today','Journal','Tools'];
 let frame='',paintedCenter=false,scrollFrame=0;
 const floatStage=add(el('span',null,'partner-bud-stage partner-float-stage'),avatar(),budCanvas());
 floating.append(floatStage);
 let stopFloatBud=()=>{};
 function paintScroll(){
  scrollFrame=0;
  if(tabs.dataset.layout!=='center')return;
  const y=Math.max(0,window.scrollY),limit=Math.min(132,Math.max(0,document.documentElement.scrollHeight-innerHeight))||132;
  const t=Math.min(1,Math.max(0,(y-10)/Math.max(1,limit-10)));
  const v=reduce.matches||document.documentElement.dataset.reduced==='true'?Number(t>=.5):t*t*(3-2*t);
  tabs.style.setProperty('--loom-center-scroll',String(Math.round(v*1000)/1000));
 }
 const scheduleScroll=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(paintScroll)};
 function paintNav(){
  const next=desktop.matches?'rail':'mobile',center=next==='mobile'&&page==='Today';
  tabs.dataset.layout=center?'center':next;tabs.dataset.frame='partner-'+next;
  if(frame!==next||paintedCenter!==center){
   stopNavBud();stopNavBud=()=>{};
   frame=next;paintedCenter=center;
   const track=el('span',null,'tab-track');track.setAttribute('aria-hidden','true');
   tabs.replaceChildren(track,...order().map(name=>{
    const isMascot=name==='Today'&&center;
    const b=btn('',event=>{
     if(name!==page)return switchPage(name);
     if(isMascot)return openShortcuts(event.currentTarget,todayModel().askContext);
     window.scrollTo({top:0,behavior:reduce.matches||reducedMotion()?'instant':'smooth'});
    },'tab');
    b.dataset.tab=name;b.setAttribute('aria-label',isMascot?'Today, ask Ember':name);
    if(isMascot){b.classList.add('loom-center-tab');b.setAttribute('aria-haspopup','dialog')}
    return add(b,isMascot?add(el('span',null,'loom-center-hit'),avatar(),budCanvas('loom-center-art')):tabIcon(name),el('span',name));
   }));
   if(center){const host=tabs.querySelector('.loom-center-hit');host.setAttribute('aria-hidden','true');stopNavBud=attachBud(host,true)}
  }
  tabs.style.setProperty('--tab-step',String((document.documentElement.dir==='rtl'?-1:1)*order().indexOf(subpages.includes(page)?'Tools':page==='GuideReader'?'Guides':page)));
  for(const b of tabs.querySelectorAll('.tab'))b.setAttribute('aria-current',b.dataset.tab===(subpages.includes(page)?'Tools':page==='GuideReader'?'Guides':page)?'page':'false');
  floating.hidden=center||['Guides','GuideReader','NightSounds','HomePets','DailyBook','Appearance'].includes(page);tabs.hidden=['GuideReader','NightSounds','HomePets','DailyBook','Appearance'].includes(page);scheduleScroll();
 }
 const onLayoutChange=()=>{paintNav();};
 desktop.addEventListener('change',onLayoutChange);reduce.addEventListener('change',scheduleScroll);
 window.addEventListener('scroll',scheduleScroll,{passive:true});
 function render(){
  if(page==='Appearance'&&root.querySelector('.scenery-editor'))return;
  if(page==='HomePets'&&root.querySelector('.loom-home-pets')||page==='DailyBook'&&root.querySelector('.daily-book-page'))return;
  if(page==='Today'&&root.querySelector('.loom-couples-quiz[open]'))return;
  todayPanel?.destroy();todayPanel=null;pairMoodPanel?.stop();pairMoodPanel=null;
  stopCalendar();stopCalendar=()=>{};backCalendar=()=>false;
  memoryView?.stop();memoryView=null;stopTools();stopTools=()=>{};
  paintNav();
  main.dataset.page='Partner'+page;
  if(!root.isConnected)main.replaceChildren(root);root.replaceChildren();
  canLeaveJournal=()=>true;
  root.classList.toggle('partner-today-view',page==='Today');
  root.classList.toggle('partner-settings-view',page==='Settings'||page==='Tools'&&!personalTools);
  stopFloatBud();stopFloatBud=()=>{};
  if(!['GuideReader','NightSounds','HomePets','DailyBook','Appearance'].includes(page)){root.append(floating);stopFloatBud=attachBud(floatStage,true);}
  if(personalTools&&page==='DailyBook'){const view=mountDailyBookPage('partner',{reader,mode:bookMode,onWishlist:openWishlist,onBack:()=>bookRoute?.exit(),onConnect:()=>switchPage('Settings')});stopTools=view.stop;root.append(view.root);return;}
  if(page==='Appearance'&&!preview){root.append(mountAppearanceStudio({node:el,add,button:btn,onBack:()=>switchPage('Settings')},'partner'));return;}
  if(personalTools&&page==='HomePets'){const view=personalTools.mountNest(()=>nestRoute?.exit(),nestInitial,devicePrefs.discreet);nestBack=view.back;stopTools=()=>{view.stop();nestBack=()=>false};root.append(view.root);return;}
  if(personalTools&&page==='NightSounds'){const view=personalTools.mountNight(goTools);stopTools=view.stop;root.append(view.root);return;}
  if(personalTools&&page==='Nutrition'){const view=personalTools.mountFood(()=>switchPage(foodReturn),foodTrends);stopTools=view.stop;root.append(view.root);return;}

  if(preview)root.append(add(el('aside',null,'partner-preview-banner'),
   add(el('div'),el('strong','Partner preview'),el('p','Sample data only. Nothing is shared.','muted')),
   btn('Exit preview',exitPreview)));
  if(page==='Journal'){
   const journal=el('div',null,'companion-journal');root.append(journal);
   canLeaveJournal=mountCompanionJournal({mount:journal,preview,el,add,btn,status,onNewEntry:personalTools?.stamp,
    discreet:devicePrefs.discreet,openBook:!preview&&!devicePrefs.discreet&&personalTools?openBook:null});
   return;
  }
  if(page==='Guides'){
   const searchView=mountGuideLibrary({main:root,getData:()=>({settings:{mode:'cycle'},goals:[],bookmarks}),today:stamp,
    node:el,add,button:btn,field:(type,name,value,opts)=>Object.assign(el('input'),{type,name,value,...opts}),article:readGuide,viewState:guideState,readingStorage:preview||devicePrefs.discreet?null:readingStore,
    pathsFor:()=>[
     {id:'support',title:'Period support',text:'Explore cycle basics and ways to support your partner.',guides:['cycle-days','flow','comfort']},
     {id:'communication',title:'Connection and intimacy',text:'Ideas for starting a conversation without making assumptions.',guides:['questions','intimacy','fertility']}
    ]});
   mountReadingDock({mount:searchView.shell,observeRoot:root,left:searchView.search,searchInput:searchView.input,
    node:el,button:btn,openAsk:openShortcuts,getAvatar:()=>mascot,askId:'partner-guides-ask-ember',askLabel:'Ask Ember'});
   void loadReadings({remote:!window.LoomAndroid}).then(()=>searchView.shell.dispatchEvent(new Event('loom:readings')));
   return;
  }
  if(page==='GuideReader'&&activeGuide){
   const g=activeGuide,id=g.id;
   const bookmark=btn('',()=>{
    const selected=bookmarks.includes(id),next=selected?bookmarks.filter(x=>x!==id):[...bookmarks,id].slice(-200);
    try{if(!preview)localStorage.setItem(guideKey,JSON.stringify(next));bookmarks=next;paintBookmark()}catch{}
   },'quiet loom-guide-reader-bookmark');
   function paintBookmark(){const selected=bookmarks.includes(id);bookmark.textContent=selected?'Remove bookmark':'Bookmark guide';bookmark.setAttribute('aria-pressed',String(selected))}
   paintBookmark();
   const sourceLink=(text,href)=>{
    const a=Object.assign(el('a',text,'quiet external'),{href,target:'_blank',rel:'noopener noreferrer'});
    if(window.LoomAndroid?.openSource)a.onclick=event=>{event.preventDefault();window.LoomAndroid.openSource(href)};
    return a;
   };
   const finish=guide(id)&&!preview&&!devicePrefs.discreet?btn('Mark as finished',()=>{}):null;
   const guideView=renderGuideReader({main:root,node:el,add,button:btn,sourceLink,guide:g,
    back:()=>switchPage('Guides'),bookmark,finish,diagram:guideDiagram,depth:guideDepth});
   guideView.heading.focus({preventScroll:true});
   if(!preview&&!devicePrefs.discreet)guideCleanup=attachGuideReading({id,header:guideView.header,paragraphs:guideView.paragraphs,finish,
    resume:getReadingHistory(readingStore).find(x=>x.id===id),storage:readingStore})||(()=>{});
   return;
  }
  if(page==='Insights'){
   const current=!devicePrefs.discreet&&(connectionState==='ready'||preview)&&snapshot?.day===stamp()?snapshot:null;
   const visible=!devicePrefs.discreet&&(preview||connectionState==='ready');
   const update=devicePrefs.discreet?'Shared details are hidden in discreet mode.':linkEnded?'Showing your saved dates and private check-ins on this device.':
    current?'Shared for '+new Intl.DateTimeFormat(undefined,{dateStyle:'long'}).format(new Date(current.day+'T12:00:00'))+'.':
    connectionState==='offline'?'You’re offline. Reconnect to see shared updates.':'Waiting for today’s shared update.';
   const title=heading(visible?'SHARED WITH YOU':'WITH EMBER','Partner insights',update);
   if(!preview&&!devicePrefs.discreet)title.append(linkEnded?btn('Open Settings',()=>switchPage('Settings')):btn('Refresh shared updates',()=>sharedSync?.wake()));
   root.append(title);
   if(visible||linkEnded&&!devicePrefs.discreet)root.append(sharedCalendarView({node:el,add,button:btn,local:linkEnded,rows:linkEnded?null:sharedRows,dates:linkEnded?localCalendar():sharedPlans,selection:calendarDay,onSelect:selectSharedDay}));
   const daily=current&&renderDailyInsight(partnerDailyInsight(current,sharedRows,stamp()),el,add);
   if(daily&&current.cycleDay)daily.querySelector('.eyebrow').textContent='Today · Cycle day '+current.cycleDay;
   const energyAction=btn(readOwnEnergy()?'Edit my energy':'Log my energy',openEnergy,'primary');
   add(root,daily,visible?energyCard(readOwnEnergy(),current?.energy,energyAction):panel('Your energy',el('p',readOwnEnergy()||ownEnergyHint()),energyAction));
   if(!preview&&!devicePrefs.discreet){
    const rows=recentCheckIns(p.slot);
    const history=el('details',null,'settings-details');
    history.append(el('summary','My check-in history'));
    history.append(el('p','Your last 30 check-in days on this device. History stays private.','muted'));
    for(const row of rows)history.append(el('p',[row.day,row.mood,row.energy].filter(Boolean).join(' · ')));
    if(rows.length){
     history.append(btn('Clear history',()=>{if(confirm('Remove your local check-in history? Today’s check-in and shared updates stay unchanged.')){clearCheckIns(p.slot);history.remove()}},'quiet'));
     root.append(history);
    }
   }
   if(personalTools&&!devicePrefs.discreet)add(root,personalTools.waterCard(true));
   if(visible)root.append(add(el('details',null,'ember-insight-privacy'),el('summary','What stays private'),el('p','Past moods, custom mood text, journal entries and other private logs are never shown here. Shared records do not predict how someone feels.','muted')));
   return;
  }
  if(page==='Memories'&&memoryRuntime){
   memoryView=mountPartnerMemories({runtime:memoryRuntime,destination:launchMemoryDestination,onBack:()=>switchPage('Tools'),onConnect:()=>switchPage('Settings')});
   launchMemoryDestination=null;root.append(memoryView.root);return;
  }
  if(page==='PartnerDates'){
   const history=planHistory('partner',reader.live,reader.expired);
   const calendar=mountPartnerDates({node:el,add,button:btn,primary:(name,fn)=>btn(name,fn,'primary'),
    savedDates:include=>preview||devicePrefs.discreet?Promise.resolve([]):history('dates',include),
    back:()=>switchPage('Tools'),today:stamp,draft:dateDraft,initialInviteId:dateInviteId,...tracker});dateDraft=null;dateInviteId=null;
   stopCalendar=calendar.stop;backCalendar=calendar.handleBack;root.append(calendar.root);return;
  }
  if(page==='Tools'&&personalTools){
   const cards=mountTools({node:el,add,button:btn,partner:true,privateMode:!!(preview||devicePrefs.discreet),openMeditation:personalTools.openMeditation,
    openNight,openGames:()=>personalTools.openGames(devicePrefs,reconcileLogReminders),openNutrition:!devicePrefs.discreet?()=>openNutrition():null,openWater:!devicePrefs.discreet&&personalTools.water,openPetals:()=>personalTools.openStreak(()=>openNest('pets')),openHome:()=>openNest(),
    openDates:()=>switchPage('PartnerDates'),openMemories:()=>switchPage('Memories'),openShopping:!preview&&!devicePrefs.discreet?()=>openShopping('partner',reader):null,openWishlist:!preview&&!devicePrefs.discreet?openWishlist:null,openBook:!preview&&!devicePrefs.discreet?openBook:null,
    openSettings:()=>switchPage('Settings')});
   stopTools=cards.stop;root.append(cards.root);return;
  }
  if(page==='Settings'||page==='Tools'){
   const settings=mountLoomSettings({node:el,add,button:btn,eyebrow:'WITH EMBER',onBack:personalTools?goTools:()=>switchPage('Today')});
   const {appendGroup,details,groups:{preferences,privacy,device,about}}=settings;
   root.append(settings.root);
   settings.root.querySelector(".title").append(floating);
   const toggle=(name,key)=>{
    const control=btn(name,()=>{
     devicePrefs[key]=!devicePrefs[key];
     if(key==='discreet'&&devicePrefs.discreet)clearEmberContext();
     if(!preview)try{localStorage.setItem('loom-partner-preferences-v1',JSON.stringify(devicePrefs));}catch{}
     applyDevicePrefs();if(key==='discreet')reconcileLogReminders();control.setAttribute('aria-pressed',String(devicePrefs[key]));paintNav();
    });
    control.setAttribute('aria-pressed',String(devicePrefs[key]));return control;
   };
   const prefs=settings.appearance({studio:!preview&&backgroundControls({node:el,add,button:btn,onOpen:()=>switchPage("Appearance")},"partner"),theme:darkMode,toggle,onTheme:value=>{
    darkMode=value;if(!preview)try{localStorage.setItem('loom-partner-theme',darkMode)}catch{}theme();
   }});
   prefs.id='partner-tool-settings';prefs.tabIndex=-1;
   appendGroup(privacy,'Privacy','Discreet Home hides your partner’s shared details on Today and Insights. It doesn’t change what either of you shares.',toggle('Discreet Home','discreet'));
   if(preview){
    appendGroup(privacy,'Preview mode',null,previewToggle(true,exitPreview));
    appendGroup(device,'Device settings','Reminders and update controls are available outside the preview.');
   }else{
    if(!personalTools)appendGroup(preferences,'Partner tools',null,
     btn('Open partner dates',()=>switchPage('PartnerDates')),btn('Open Memories',()=>switchPage('Memories')));
    const backup=!localOnly&&makeConnectionBackup?.();
    // Keep the existing lazy backup form and give its disclosure the shared Settings treatment.
    if(backup)backup.classList.add('settings-details','settings-backup');
    const returnToLoom=()=>{
     clearLogReminderSettings('partner');syncLogReminders('partner',{paused:true});remove(emberLocalKey);location.reload();
    };
    if(localOnly){
     appendGroup(privacy,'Ember on this device','You’re unlinked. New entries stay on this device.',
      btn('Return to my Loom',returnToLoom),details('Link with a partner',createPartnerJoinForm()),
      hasSavedPlans('partner')&&btn('Erase saved dates, wishes and shopping lists',()=>{
       if(!confirm('Erase your saved shared dates, wishes and shopping lists? Your companion journal stays on this device.'))return;
       eraseSavedPlans('partner',p.slot);savedDates=[];datesLoad++;render();
      },'danger'));
    }else{
     const reconnect=reconnectForm(p,linkEnded);
     const disconnect=async keep=>{
      if(!stillLinked()){location.reload();return}
      if(!confirm(keep?'Disconnect and keep using Ember? Your synced dates, wishes and shopping lists will stay on this device.':'Disconnect and erase saved shared dates, wishes and shopping lists? Your companion journal stays on this device.'))return;
      try{
       if(keep){
        await saveDisconnectedHistory(p,stillLinked);
        localStorage.setItem(emberLocalKey,p.slot);
       }else eraseSavedPlans('partner',p.slot);
       localStorage.removeItem(readerKey);
      }catch{alert('Could not change your connection. Check device storage and try again.');return}
      memoryRuntime?.sync.clearWidget();discardQueuedMood('partner');
      if(keep)location.reload();else returnToLoom();
     };
     appendGroup(privacy,'Partner connection',archiveNotice,linkEnded?reconnect:details('Reconnect after expiry',reconnect),
      previousPlans(()=>stillLinked()?p:null,linkEnded),backup,details('Connection options',
       btn('Disconnect and keep using Ember',()=>disconnect(true)),
       btn('Disconnect and return to my Loom',()=>disconnect(false),'danger')));
    }
    const screenshots=makeScreenshotControls?.();
    if(screenshots)appendGroup(privacy,'Screenshots','Startup errors can always be captured.',screenshots);
    const battery=batterySettingsControl({node:el,add,button:btn});
    if(battery)appendGroup(device,batterySettingsTitle,null,battery);
    if(connectAi&&topicFollowupsSupported()){
     const enabled=topicFollowupsEnabled();
     appendGroup(device,'AI follow-ups','Only a broad topic is sent for an optional question. Your messages and private logs stay on this device.',
      btn(enabled?'Turn off AI follow-ups':'Turn on AI follow-ups',()=>{
       if(topicFollowupsEnabled()){setFollowupsEnabled(false);render();}
       else connectAi(()=>render());
      }));
    }
    if(personalTools&&!devicePrefs.discreet)appendGroup(privacy,'Personal logs',null,btn('Water intake',personalTools.water),btn('Open food log',()=>openNutrition('Settings')));
    const reminder=createDailyInsightReminder();
    if(reminder)appendGroup(device,'Daily reminder','A simple nudge to open Loom. No health or journal details appear in notifications.',reminder);
    const logReminders=createLogReminderSettings('partner',reconcileLogReminders);
    if(logReminders)appendGroup(device,'Check-in reminders','Notifications never show personal details. Shared cycle nudges use only a current update already visible to you in Loom.',logReminders);
    if(window.LoomAndroid?.loomCompanionWidgetAvailable?.())appendGroup(device,'Pia & Ember widget','A home-screen companion with no shared photos.',btn('Add Pia & Ember widget',()=>window.LoomAndroid.pinLoomCompanionWidget?.()));
    if(!device.children.length)appendGroup(device,'Device settings','More device controls are available in the Android app.');
    const updates=makeUpdateControls?.();if(updates)about.append(updates);
   }
   appendGroup(about,'About the app','A private space to check in and stay connected. Guides are educational, not medical advice.',btn('Browse guides',()=>switchPage('Guides')));
   return;
  }
  const quiz=linkedDailyQuiz('partner',devicePrefs,reader.live())||createCouplesQuiz({role:'partner',scope:p?.slot,sample:preview});
  pairMoodPanel=mountRoleMoodCard({role:'partner',settings:devicePrefs,readOwn:readOwnMood,onLog:()=>openMood(),preview,getPair:()=>linkEnded||devicePrefs.discreet?null:moodPair('partner')});
  const portrait=add(el('span',null,'partner-bud-stage ember-today-avatar'),avatar(),budCanvas());
  portrait.setAttribute('aria-hidden','true');
  todayPanel=mountPartnerToday({node:el,add,button:btn,quiz,moodCard:pairMoodPanel.root,portrait,attachBud,actions:{
   ask:openShortcuts,
   energy:openEnergy,mood:openMood,journal:()=>switchPage('Journal'),calendar:date=>{calendarDay=date||stamp();switchPage('Insights');},
   sync:()=>linkEnded?switchPage('Settings'):sharedSync?.wake(),
   home:personalTools?()=>openNest():null,
   date:upcoming=>{
    if(!todayModel().canShare&&(!linkEnded||devicePrefs.discreet))return;
    if(upcoming?.id)dateInviteId=upcoming.id;
    else if(!linkEnded)dateDraft={planning:true,day:stamp()};
    switchPage('PartnerDates');
   },
   memory:item=>{if(todayModel().canShare)openMemories(item?{memoryId:item.id}:null);}
  }});
  root.append(todayPanel.root);
  todayPanel.update(todayModel());
  if(personalTools){
   const player=mountNightNowPlaying({node:el,add,button:btn,open:openNight});
   todayPanel.root.append(player.root);
   if(!devicePrefs.discreet){todayPanel.root.querySelector('.ember-today-hero').after(dailyBookCard('partner',openBook,true));todayPanel.root.append(personalTools.waterCard(false));}
   stopTools=player.dispose;
  }
 }
 let savedDates=[],datesLoad=0;
 function localCalendar(){
  let personal=[];
  try{personal=tracker.readPrivate()}catch{}
  return partnerDateCalendar([...savedDates,...personal]);
 }
 async function restoreCalendar(){
  const revision=++datesLoad;
  if(!linkEnded||devicePrefs.discreet||(!stillLinked()&&!localOnly))return;
  try{
   const entries=await planHistory('partner',reader.live,reader.expired)('dates',true);
   if(disposed||revision!==datesLoad||devicePrefs.discreet||!linkEnded)return;
   savedDates=entries;sharedDirty=true;reconcileSharedView();
  }catch{/* The private calendar is still usable without the archive. */}
 }
 const todayModel=()=>{
  const day=stamp(),data=buildPartnerToday({day,status:connectionState,snapshot,rows:sharedRows,dates:sharedPlans,
   ownEnergy:readOwnEnergy(),ownEnergyHint:ownEnergyHint(),discreet:devicePrefs.discreet,nextDate:latestPlan,memory:latestMemory});
  if(linkEnded&&!devicePrefs.discreet){
   data.localCalendar=true;data.localQuiz=localOnly;
   data.calendar=sharedCalendarWeek({day,rows:null,dates:localCalendar(),visible:true});
   if(localOnly){data.connection='On device';data.copy='Your pages and check-ins stay here. Open your calendar to revisit saved plans.'}
  }
  if(preview&&!devicePrefs.discreet)data.calendar=sharedCalendarWeek({day,rows:sharedRows,visible:true});
  if(privateEnergy()&&data.myEnergy)return {...data,myEnergy:data.myEnergy+' · Private'};
  return data;
 };
 function reconcileSharedView(){
  if(!['Today','Insights'].includes(page))return;
  if(page==='Today'&&todayPanel){
   todayPanel.update(todayModel());sharedDirty=false;return;
  }
  if(sharedDirty&&!document.querySelector('dialog[open]')){sharedDirty=false;render();}
 }
 function applyShared(next,markers,entries,nextMessage,phase='ready'){
  const plans=entries===undefined?sharedPlans:partnerDateCalendar(entries);
  const plan=entries===undefined?latestPlan:projectPartnerNextDate(entries,stamp());
  if(JSON.stringify(next)!==JSON.stringify(snapshot)||JSON.stringify(markers)!==JSON.stringify(sharedRows)||plans.signature!==sharedPlans.signature||nextMessage!==msg||phase!==connectionState)sharedDirty=true;
  snapshot=next;sharedRows=markers;sharedPlans=plans;latestPlan=plan;msg=nextMessage;connectionState=phase;
  if(phase==='revoked'){
   void restoreCalendar();
   discardQueuedMood('partner');latestMemory=null;clearEmberContext();root.querySelector('.loom-couples-quiz[open]')?.close();
  }
  reconcileLogReminders();
  reconcileSharedView();
  if(pendingReminder){
   const {day,mask}=pendingReminder;pendingReminder=null;
   if(phase!=='revoked'&&day===stamp())openLogReminder(mask);
  }
 }
 async function load(){
  busy=true;const current=++generation,startedEnergy=energyRevision,readDay=stamp();
  try{
   if(!stillLinked())throw Object.assign(Error('This sharing code is no longer active.'),{code:'expired'});
   const z=await exchange('read',p);
   const next=z.snapshot?await decryptUpdate(p,z.snapshot):null;
   if(current!==generation)return;
   const [markers,plans,own]=await Promise.allSettled([readSharedMarkers(p,exchange),tracker.read(),
    datesAccess(p).then(async access=>decryptPartnerEnergy(p,(await exchange('energy-read',{...p,access})).energy,readDay))]);
   if(current!==generation)return;
   if(!stillLinked())throw Object.assign(Error('This sharing code is no longer active.'),{code:'expired'});
   for(const item of [markers,plans])if(item.status==='rejected'&&item.reason?.code==='expired')throw item.reason;
   if(!energyWriting&&startedEnergy===energyRevision&&readDay===stamp()){
    const ok=own.status==='fulfilled';
    if(ownEnergyRead?.day!==readDay||ownEnergyRead?.ok!==ok)sharedDirty=true;
    ownEnergyRead={day:readDay,ok};
    if(ok&&!privateEnergy()&&own.value!==readOwnEnergy()){cacheOwnEnergy(readDay,own.value);sharedDirty=true;}
   }
   const failed=[markers,plans].find(item=>item.status==='rejected'&&item.reason?.code!=='not-ready');
   applyShared(next,markers.status==='fulfilled'?markers.value:sharedRows,
    plans.status==='fulfilled'?plans.value:plans.reason?.code==='not-ready'?[]:undefined,
    failed?'Some shared updates are temporarily unavailable.':next?.day===stamp()?'':'No current cycle or energy update has been shared.',failed?'paused':'ready');
   if(failed)throw failed.reason;
   if(own.status==='rejected'&&own.reason?.code==='rate-limited')throw own.reason;
  }catch(error){
   if(current!==generation)return;
   if(error.code==='expired'){linkEnded=true;applyShared(null,null,[],error.message,'revoked')}
   else if(msg!=='Some shared updates are temporarily unavailable.')applyShared(snapshot,sharedRows,undefined,'Shared updates are paused. Loom will retry.',navigator.onLine===false?'offline':'paused');
   if(!linkEnded)throw error;
  }finally{if(current===generation)busy=false}
 }
 const back=()=>{if(shoppingBack()||wishlistBack()||personalTools?.sheetBack()||closeOpenCouplesQuiz())return true;if(moodDialog.open){moodDialog.close();return true}if(energyDialog.open){energyDialog.dispatchEvent(new Event('cancel',{cancelable:true}))&&energyDialog.close();return true}if(shortcut.open){shortcut.close();return true}if(page==='DailyBook'){bookRoute?.exit();return true}if(page==='HomePets'){if(!nestBack())nestRoute?.exit();return true}if(page==='Appearance'){switchPage('Settings');return true}if(page==='NightSounds'||page==='Settings'){goTools();return true}if(page==='Nutrition'){switchPage(foodReturn);return true}if(page==='GuideReader'){switchPage('Guides');return true}if(page==='Memories'){if(!memoryView?.handleBack())switchPage('Tools');return true}if(page==='PartnerDates'){if(!backCalendar())switchPage('Tools');return true}if(page==='Today'){if(preview){exitPreview();return true}return false}switchPage('Today');return true};
 window.loomBack=back;
 const openMemories=(destination='camera')=>{
  if(!memoryRuntime)return false;
  if(page==='Memories'){memoryView?.openFromWidget(destination);return true;}
  if(page==='Journal'&&!canLeaveJournal())return true;
  if(shortcut.open)shortcut.close();launchMemoryDestination=destination;switchPage('Memories',true);return true;
 };
 if(!preview)window.loomOpenPartnerMemories=openMemories;
 const openDailyInsight=()=>{
  if(root.querySelector('.loom-couples-quiz[open]')||page==='Memories'||page==='Journal'&&!canLeaveJournal())return true;
  if(shortcut.open)shortcut.close();
  switchPage('Today');return true;
 };
 const openLogReminder=mask=>{
  if(devicePrefs.discreet||document.querySelector('dialog[open]')||page==='Memories'||page==='Journal'&&!canLeaveJournal())return true;
  const set=logReminderSettings('partner');
  if(connectionState==='loading'&&set.cycle&&(mask&(reminderBits.sharedPeriod|reminderBits.sharedOvulation))){
   pendingReminder={day:stamp(),mask};return true;
  }
  const repeating=(set.mood&&!readOwnMood()?reminderBits.mood:0)|(set.games&&!personalTools?.gamePlayed()?reminderBits.games:0);
  const current=(Number(mask)||0)&(repeating|(set.cycle?reminderSharedCycle()[stamp()]||0:0));
  if(!current)return true;
  switchPage('Today');personalTools?.openReminderSummary(current,openMood,devicePrefs);return true;
 };
 if(!preview){window.loomOpenDailyInsight=openDailyInsight;window.loomOpenLogReminder=openLogReminder;}
 const stopTodayMemory=memoryRuntime?.subscribe(state=>{
  if(linkEnded||!stillLinked())return;
  const previous=latestMemory?.id??null;
  latestMemory=projectPartnerRecentMemory(state);
  if(previous!==(latestMemory?.id??null)&&page==='Today')reconcileSharedView();
 },{includeMoments:false,active:false});
 const onOffline=()=>!linkEnded&&applyShared(snapshot,sharedRows,undefined,'Offline. Shared updates will resume when you reconnect.','offline');
 const onConnectionStorage=event=>{if(event.key===readerKey&&!stillLinked()){generation++;linkEnded=true;applyShared(null,null,[],'This sharing code is no longer active.','revoked');}};
 if(!preview){
  if(localOnly)void restoreCalendar();else sharedSync=startPartnerForegroundSync(load,{canRun:()=>!linkEnded&&['Today','Insights'].includes(page)});
  reconcileLogReminders();
  window.addEventListener('loom:partner-daily-game-played',reconcileLogReminders);
  window.addEventListener('loom:reminder-permission',reconcileLogReminders);
  window.addEventListener('offline',onOffline);window.addEventListener('storage',onConnectionStorage);
  document.addEventListener('close',reconcileSharedView,true);
 }
 render();
 return ()=>{
  disposed=true;clearTimeout(moodRollover);stopFloatBud();stopTools();personalTools?.closeSheet();guideCleanup();stopCalendar();stopNavBud();generation++;sharedSync?.stop();window.removeEventListener('offline',onOffline);window.removeEventListener('storage',onConnectionStorage);document.removeEventListener('close',reconcileSharedView,true);
  device.removeEventListener('change',theme);desktop.removeEventListener('change',onLayoutChange);reduce.removeEventListener('change',scheduleScroll);
  window.removeEventListener('scroll',scheduleScroll);if(scrollFrame)cancelAnimationFrame(scrollFrame);
  clearEmberContext();shortcut.remove();energyDialog.remove();releaseMoodArt();moodDialog.remove();delete tabs.dataset.frame;delete tabs.dataset.layout;tabs.style.removeProperty('--loom-center-scroll');
  memoryView?.stop();stopTodayMemory?.();todayPanel?.destroy();pairMoodPanel?.stop();memoryRuntime?.dispose();
  if(window.loomBack===back)window.loomBack=previousBack;
  nestRoute?.stop();bookRoute?.stop();
  if(window.loomOpenPartnerNest===openHomeFromWidget)delete window.loomOpenPartnerNest;
  if(window.loomOpenDailyInsight===openDailyInsight)window.loomOpenDailyInsight=previousDailyInsight;
  if(window.loomOpenLogReminder===openLogReminder)window.loomOpenLogReminder=previousLogReminder;
  window.removeEventListener('loom:partner-daily-game-played',reconcileLogReminders);
  window.removeEventListener('loom:reminder-permission',reconcileLogReminders);
  if(window.loomOpenPartnerMemories===openMemories)window.loomOpenPartnerMemories=previousMemories;
  if(window.loomOpenNightSounds===openNight)window.loomOpenNightSounds=previousNight;
  if(personalTools)delete document.documentElement.dataset.petalCosmetic;
  document.documentElement.dir=oldDir;
  if(oldReduced===undefined)delete document.documentElement.dataset.reduced;else document.documentElement.dataset.reduced=oldReduced;
  delete document.documentElement.dataset.loomPartner;
 };
}
