import {clearHistory} from './loom-partner-relink.js';
import {expiredKey} from './partner-auto-sharing.js';
import {mountHomePets,homePetsHistory} from './loom-home-pets.js';
import {mountLoomSettings,settingsCards} from './loom-settings.js';
import {queueHomeWidgetRefresh,clearLocalHome,reconcileHomeWidget} from './loom-home.js';
import {saveSharedPetProgress,clearLocalPetCollection} from './loom-streak-pets.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {createConnectedMomentsStore} from './loom-connected-moments.js';
import {wishlistBack} from './loom-wishlist.js';
import {journalBrowser} from './journal-browser.js';
import {applyPetalCosmetics,clearPetalRewards,syncPetalStoreRewards} from './loom-petal-store.js';
import {mountPetals,mountPetalsShortcut,petalsAllowed} from './loom-petals.js';
import {dailyQuietGame,clearDailyGames,recordDailyGameResult,getDailyGameInsights} from './loom-daily-games-model.js';
import {backgroundControls,mountAppearanceStudio,startBackground,clearBackground} from './loom-background.js';
import {clearPigmentGame,pigmentDay} from './loom-petal-pigments-model.js';
import {clearGameHistory,recordGamePlayed} from './loom-play-history.js';
import {mountTools} from './loom-tools.js';
import {createDailyInsightReminder} from './loom-daily-insight-reminder.js';
import {ownerCycleReminders,reminderBits} from './loom-log-reminders-model.js';
import {clearLogReminderSettings, createLogReminderSettings, openLogReminderSummary, logReminderSettings, syncLogReminders} from './loom-log-reminders.js';
import {ownerDailyInsight,renderDailyInsight} from './loom-daily-insight.js';
import {createCouplesQuiz,closeOpenCouplesQuiz} from './loom-couples-quiz.js';
import {writeQuizDraft} from './loom-couples-quiz-model.js';
import {mountPartnerDates} from './loom-partner-dates.js';
import {readWebBuild,checkWebBuild,webUpdateAlerts,setWebUpdateAlerts,watchWebUpdates} from './loom-about-update.js';
import {makePartnerMemoryRuntime,mountPartnerMemories} from './loom-partner-memories.js';
import {createPartnerMemoryStore} from './loom-partner-memory-store.js';
import {clearPrivateDates} from './loom-private-dates.js';
import {partnerDateCalendar,partnerDatesVisible} from './loom-partner-dates-model.js';
import {openWater,waterCard,startWaterReminders,clearWater} from './loom-water.js';
import {mountNutrition} from './loom-nutrition.js';
import {nutritionVisible} from './loom-nutrition-model.js';
import {partnerNutrition,readPartnerPetals,checkInPartnerPetal} from './storage.js';
import {mountNightSounds} from './loom-night-sounds.js';
import {mountNightScene} from './loom-night-scene.js';
import {mountNightNowPlaying} from './loom-night-player-ui.js';
import {mountPetalMeditation} from './loom-meditation.js';
import {clearGuidedJournalDrafts} from './guided-journal-drafts.js';
import {automaticCloudBackup,cloudBackupSupported,createCloudBackupSettings,prepareGoogleAiAccount,stopAutomaticJournalBackups} from './loom-cloud-backup.js';
import {createPartnerBackupPanel,createPartnerBackupSettings} from './partner-backup-settings.js';
import {openSharedWishlist,dailyBookCard,mountDailyBookPage,mountRoleMoodCard,moodShareScope,queueRoleMood,isPartnerView,mountPartnerSettings,mountPartnerView,syncPartnerSharing,ownerPartnerDates,ownerPartnerMemoryPair,ownerEnergyInsights,linkedDailyQuiz,linkedPigmentGame,linkedStreakPets,createPartnerJoinForm,mountWalkthroughPartnerShare} from './loom-partner.js';
import {clearLoomConversationHistory,mountConversationHistory,recordLoomConversation} from './loom-desktop-chat.js';
import {configureApprovedAi,configurePersonalAi,restoreApprovedAi,signOutSharedAi,aiConnectionType,guideDraftDisclosure,guideDraftsEnabled,guideDraftsSupported,setGuideDraftsEnabled,casualGreetingDeck,setCasualConsent,topicFollowupsSupported,topicFollowupsEnabled,setFollowupsEnabled,followupDisclosure,webFollowupStatus} from './loom-casual-client.js';
import {animateLoomChat,mountLoomChat} from './loom-chat.js';
import {mountReadingDock} from './loom-reading-dock.js';
import {mountInsightReader,readingPanel} from './loom-insight-reader.js';
import {attachGuideReading,clearGuideReading} from './loom-guide-progress.js';
import {renderGuideReader} from './loom-guide-reader.js';
import {guideDepth} from './loom-guide-depth.js';
import {guideDiagram} from './loom-guide-diagrams.js';
import {floralIcon,tabIcon,backArrow} from './floral-icons.js';
import {mountWeekCalendar} from './today-week-calendar.js';
import {cancelViewMotion,openMotion,viewMotion} from './motion.js';
import * as M from './model.js';
import {cycleDateKind,cycleMedicationForDates,updateCycleProfile} from './ovulation-estimate.js';
import {pillLabel,cycleEffectInfo} from './loom-pill-catalog.js';
import {read,transact,erase,startSample,exitSample,restore,restoreCloud,hasCompletedCloudRestore,recoverRaw,saveCalendarMarks,readPetals,checkInPetal,hasPendingWelcomeTour,dismissWelcomeTour,readNutrition,setNutritionEnabled,saveNutritionEntry,removeNutritionEntry,toggleNutritionFavorite} from './storage.js';
import {parseBackup,backupSummary,maxBackupBytes} from './backup.js';
import {topics,guide} from './guides.js';
import {launchOnboarding} from './onboarding.js';
import {launchWelcomeTour} from './loom-welcome-tour.js';
import {batterySettingsTitle,batterySettingsAvailable,openBatterySettings,batterySettingsControl} from './loom-android-battery.js';
import {appendSetupMemoryNote} from './loom-setup-memory-note.js';
import {knowledgeGuide,loadReadings,suggestedGuideIds} from './knowledge-library.js';
import {cachedGuide} from './loom-guide-search.js';
import {loomPresence} from './loom-presence.js';
import {mountAskLoom} from './ask-loom-ui.js';
import {mountGuideLibrary} from './guide-library.js';
import {mountMascot,resolveMascotAppearance} from './mascot.js';
import {connectSticker} from './sticker.js';
import {dayDetails} from './insight-calendar.js';
import {periodFlow} from './loom-cycle-fields.js';
import {launchCheckin} from './checkin.js';
import {mountPackChat} from './loom-pack-chat.js';
import {renderDashboard,renderDailyForYou,renderFeaturedForYou} from './dashboard.js';
import {secondary} from './secondary.js';
const main=document.querySelector('#main'), sheet=document.querySelector('#sheet'), tabs=document.querySelector('#tabs'), live=document.querySelector('#live');
let disposeSticker=()=>{}, disposeMascot=()=>{}, disposeReader=()=>{}, disposeCheckin=()=>{}, disposeTools=()=>{};
let reader=null,readerSequence=0,stopPartnerPreview=null,stopPartnerSettings=null;
const today=M.dateKey, $=id=>document.getElementById(id);
let data, route='Today', selected=today(), journalFilter='All', modalReturn=null, pillsDay=today(), toastTimer;
const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined&&txt!==null)e.textContent=txt;if(cls)e.className=cls;return e};
const add=(e,...kids)=>{e.append(...kids.filter(Boolean));return e};
const button=(txt,fn,cls='quiet')=>{const e=node('button',txt,cls);e.type='button';e.addEventListener('click',fn);return e};
const label=(t,c)=>add(node('label',null,'field'),node('span',t),c);
const field=(type,name,value='',attrs={})=>Object.assign(node('input'),{type,name,value},attrs);
const primary=(txt,fn)=>button(txt,fn,'primary');
const title=(k,t,p)=>add(node('div',null,'title'),node('p',k,'eyebrow'),node('h1',t),p&&node('p',p,'muted'));
const state=s=>s==='taken'?'Taken':s==='skipped'?'Skipped':'Not recorded';
const onNative=()=>Boolean(window.LoomAndroid);
const loomDesktop=matchMedia('(min-width:900px)');
function toast(msg){live.textContent=msg;live.classList.add('shown');clearTimeout(toastTimer);toastTimer=setTimeout(()=>live.classList.remove('shown'),3200)}
async function save(fn,msg,opts={}){try{const day=today(),before=data.entries[day]?.mood;const scope=moodShareScope('owner',data.settings);data=await transact(fn,{journalLog:opts.journalLog});const after=data.entries[day]?.mood;if(!stopPartnerPreview&&scope&&today()===day){const disclosed=opts.moodLog?.date===day&&opts.moodLog?.scope===scope;if(disclosed||before&&!after)queueRoleMood({role:'owner',settings:()=>data.settings,scope,value:after,disclosed:true})}if(!data.settings.demo&&!stopPartnerPreview)automaticCloudBackup.queue();reconcileReminder();if(opts.render===false)syncPartnerSharing(data);if(opts.close&&sheet.open)sheet.close();if(opts.render!==false)render();if(msg)toast(msg);return true}catch(e){const err=sheet.open?sheet.querySelector('.error'):route==='Checkin'?main.querySelector('.checkin-page .error'):null;if(err)err.textContent=e.message;else toast(e.message);return false}}
let sheetBack=null;
sheet.addEventListener('cancel',event=>{if(sheetBack?.())event.preventDefault()});
function openSheet(k,t,...content){
 sheetBack=null;
 const alreadyOpen=sheet.open;
 if(!alreadyOpen)modalReturn=document.activeElement;else sheet.dispatchEvent(new Event('loom:switch-sheet'));
 const x=button('',()=>sheet.close(),'quiet close');
 add(x,floralIcon('close'));x.setAttribute('aria-label','Close');
 sheet.replaceChildren(add(node('header',null,'sheet-head'),add(node('div'),node('p',k,'eyebrow'),Object.assign(node('h2',t),{id:'sheet-title'})),x),...content);
 if(!alreadyOpen)sheet.showModal();sheet.scrollTop=0;
 if(!sheet.querySelector('.loom-meditation'))openMotion(sheet,alreadyOpen);
}
sheet.addEventListener('close',()=>{if(modalReturn?.isConnected)modalReturn.focus()});
function openMeditation(){
 const {root,stop}=mountPetalMeditation({...toolPrivacy(),node,add,button,primary,reduced:()=>document.documentElement.dataset.reduced==='true'||Boolean(data?.settings.reduced)});
 openSheet('WITH LOOM','Petal breathing',root);
 const cleanup=()=>{stop();sheet.removeEventListener('close',cleanup);sheet.removeEventListener('loom:switch-sheet',cleanup)};
 sheet.addEventListener('close',cleanup);sheet.addEventListener('loom:switch-sheet',cleanup);
}
let nightReturn='Tools',nightHistory=0,activeNightRoute=0,showNightFromLaunch=false,nightReturning=false;
function toolPrivacy(){
 const partner=isPartnerView()||document.documentElement.dataset.loomPartner==='true';
 let discreet=!!data?.settings.discreet;
 if(partner)try{discreet=JSON.parse(localStorage.getItem('loom-partner-preferences-v1')||'{}')?.discreet===true}catch{discreet=true}
 return {role:partner?'partner':'owner',privateMode:Boolean(stopPartnerPreview||data?.settings.demo||discreet)}
}
function openNightSounds(from=route==='Today'?'Today':'Tools'){
 if(route==='NightSounds')return true;
 if(!data){showNightFromLaunch=true;return false;}
 if(route==='Setup'||stopPartnerPreview||isPartnerView())return false;
 nightReturn=from==='Today'?'Today':'Tools';
 activeNightRoute=++nightHistory;
 try{window.history.pushState({...window.history.state,loomNight:activeNightRoute},'');}catch{}
 page('NightSounds');return true;
}
function returnFromNightSounds(){
 if(route!=='NightSounds')return;
 activeNightRoute=0;nightReturning=false;
 page(nightReturn);
}
function backFromNightSounds(){
 if(nightReturning)return;
 if(window.history.state?.loomNight===activeNightRoute){
  nightReturning=true;window.history.back();return;
 }
 returnFromNightSounds();
}
window.loomOpenNightSounds=()=>openNightSounds();
window.addEventListener('popstate',()=>{
 if(route==='NightSounds'&&window.history.state?.loomNight!==activeNightRoute)returnFromNightSounds();
});
function nightSoundPage(goBack,to){
 const back=backArrow(button,goBack,'Back to '+to,'loom-night-page-back');
 const label=node('p','LOOM TOOLS','eyebrow');
 const heading=node('h1','Night Sounds');heading.id='loom-night-page-title';
 const scene=mountNightScene({node});
 const {root,stop,controls,nextWallpaper}=mountNightSounds({...toolPrivacy(),node,add,button,primary,scene,floatingControls:true});
 const header=add(node('header',null,'loom-night-page-head'),back,add(node('div'),label,heading),button('Next scene',nextWallpaper,'next-wallpaper'));
 const playback=add(node('div',null,'loom-night-player-float'),controls);
 const screen=add(node('section',null,'loom-night-page'),header,root,playback);
 screen.setAttribute('aria-labelledby',heading.id);return {root:screen,stop};
}
function showNightSounds(){const view=nightSoundPage(backFromNightSounds,nightReturn);disposeTools=view.stop;main.append(view.root);}
let toolOpenSequence=0;

async function openGames({coloring=false,partner=null,daily=false}={}){
 const from=route,active=partner?.active??(()=>route===from&&(daily?['Today','Insights']:['Tools']).includes(route));
 const seq=++toolOpenSequence;
 try{
  const [feature,shade,dream]=await Promise.all([import('./loom-quiet-games.js'),import('./loom-shade-game.js'),import('./loom-dream-grove.js')]);
  const settings=partner?(partner.settings??{}):data?.settings;
  const petalRewards=petalsAllowed(settings)?syncPetalStoreRewards(await (partner?readPartnerPetals():readPetals()).catch(()=>[]),partner?.storage):null;
  if(seq!==toolOpenSequence||!active()||sheet.open)return;
  const dailyGame=daily?dailyQuietGame(pigmentDay()):null;
  const persistent=!settings?.demo&&!settings?.discreet&&!stopPartnerPreview;
  const role=partner?'partner':'owner';
  const dailyOptions=dailyGame=>({dailyGame,pigmentPair:persistent?linkedPigmentGame(role,settings):null,onDailyComplete:score=>{
   if(dailyGame&&persistent&&recordDailyGameResult(dailyGame,score,{storage:partner?.storage})){

    if(partner)dispatchEvent(new Event('loom:partner-daily-game-played'));else reconcileOwnerLogReminders();
   }
  }});
  const {root,stop,back}=feature.mountQuietGames({
   node,add,button,primary,openColoring:coloring,petalRewards,storage:partner?.storage,savePigments:persistent,
   mountShadeGame:shade?.mountShadeGame,mountDreamGrove:dream?.mountDreamGrove,
   onGamePlayed:game=>recordGamePlayed(game,settings,{storage:partner?.storage}),
   ...(dailyGame?dailyOptions(dailyGame):{dailyOptions,reminders:persistent?createLogReminderSettings(role,partner?.sync??reconcileOwnerLogReminders,window.LoomAndroid,true):null})
  });
  openSheet(daily?'TODAY’S CHALLENGE':'LOOM TOOLS',daily?'Daily Games':'Quiet Games',root);
  const intercept=back?()=>root.isConnected&&back():null;
  sheetBack=intercept;
  const cleanup=e=>{if(e.type==='close'&&sheet.open&&root.isConnected)return;stop?.();if(sheetBack===intercept)sheetBack=null;sheet.removeEventListener('close',cleanup);sheet.removeEventListener('loom:switch-sheet',cleanup)};
  sheet.addEventListener('close',cleanup);sheet.addEventListener('loom:switch-sheet',cleanup);
 }catch{if(seq===toolOpenSequence&&active())toast('Could not open this tool. Try again.')}
}
let ownerNestBack=()=>false,ownerNestRoute=null,ownerNestInitial='habitat';
function mountNest(role,goBack,initial,readOnly=false){
 const restricted=Boolean(readOnly||stopPartnerPreview||(role==='owner'&&(data?.settings?.demo||data?.settings?.discreet)));
 return mountHomePets({role,initial,onBack:goBack,readOnly:restricted,read:role==='owner'?readPetals:readPartnerPetals,
  remote:restricted?null:linkedStreakPets(role,role==='owner'?data?.settings:{})});
}
function openLoomHome(initial='habitat'){
 if(route==='HomePets')return true;
 const from=route;
 ownerNestRoute=homePetsHistory(()=>{if(route==='HomePets')page(from)});
 ownerNestInitial=initial;
 page('HomePets');return true;
}
let ownerBookRoute=null,ownerBookMode='shared';
function openDailyBook(mode){
 if(data.settings.demo||data.settings.discreet||route==='DailyBook')return false;
 const from=route;ownerBookMode=mode;
 ownerBookRoute=homePetsHistory(()=>{if(route==='DailyBook')page(from)});
 page('DailyBook');return true;
}
const openWishlist=()=>openSharedWishlist('owner',()=>page('Partner'),partnerDatesVisible(data.settings)?openPartnerDateDraft:null);
function showDailyBook(){
 const view=mountDailyBookPage('owner',{mode:ownerBookMode,onWishlist:openWishlist,onBack:()=>ownerBookRoute?.exit(),onConnect:()=>page('Partner')});
 disposeTools=view.stop;main.append(view.root);
}
function showLoomHome(){
 const view=mountNest('owner',()=>ownerNestRoute?.exit(),ownerNestInitial);
 ownerNestBack=view.back;disposeTools=()=>{view.stop();ownerNestBack=()=>false};
 main.append(view.root);
}
function openPetalStreak(){
 if(!petalsAllowed(data?.settings))return;
 const stamp=async()=>{
  const days=await checkInPetal();
  main.querySelector('[data-petals-shortcut]')?.dispatchEvent(new CustomEvent('loom:petals-change',{detail:days}));
  if(petalsAllowed(data?.settings))syncPetalStoreRewards(days);
  main.querySelector('.loom-petal-store')?.dispatchEvent(new CustomEvent('loom:petals-change',{detail:days}));
  return days;
 };
 const content=mountPetals({node,add,primary,read:readPetals,stamp});
 openSheet('DAILY CHECK-IN','Petals Streak',content,button('Streak Pets',()=>openLoomHome('pets'),'quiet loom-pet-open'));
}
function partnerToolViews(){
 const scope='loom-partner-tools:';
 const keys=()=>Array.from({length:localStorage.length},(_,index)=>localStorage.key(index)).filter(key=>key?.startsWith(scope));
 const storage=Object.freeze({
  get length(){return keys().length},key:index=>keys()[index]?.slice(scope.length)??null,
  getItem:key=>localStorage.getItem(scope+key),
  setItem:(key,value)=>localStorage.setItem(scope+key,value),
  removeItem:key=>localStorage.removeItem(scope+key)
 });
 const openStreak=(openPets)=>{
  const stamp=async()=>{
   const days=await checkInPartnerPetal();
   syncPetalStoreRewards(days,storage);
   main.querySelector('.loom-petal-store')?.dispatchEvent(new CustomEvent('loom:petals-change',{detail:days}));
   return days;
  };
  const view=mountPetals({node,add,primary,read:readPartnerPetals,stamp});
  openSheet('DAILY CHECK-IN','Petals Streak',view,button('Streak Pets',openPets,'quiet loom-pet-open'));
 };
 const isActive=()=>document.documentElement.dataset.loomPartner==='true'&&main.dataset.page==='PartnerTools';
 const openPartnerGames=(settings,sync)=>openGames({partner:{storage,settings,sync,active:isActive}});
 const openPartnerDailyGame=settings=>openGames({daily:true,partner:{storage,settings,active:()=>document.documentElement.dataset.loomPartner==='true'&&['PartnerToday','PartnerInsights'].includes(main.dataset.page)}});
 return {
  storage,openMeditation,openStreak,mountNest:(back,initial,readOnly)=>mountNest('partner',back,initial,readOnly),openGames:openPartnerGames,stamp:()=>checkInPartnerPetal().catch(()=>null),
  openReminderSummary:(mask,mood,settings)=>openLogReminderSummary(mask,{open:openSheet,node,add,button,
   mood:()=>{sheet.close();mood()},games:()=>{sheet.close();openPartnerDailyGame(settings)}}),
  gamePlayed:()=>Boolean(getDailyGameInsights(today(),{storage}).today),
  sheetBack:()=>sheet.open&&ownerBackForTool(),
  closeSheet:()=>{if(sheet.open)sheet.close();},
  mountNight:back=>nightSoundPage(back,'Tools'),
  mountFood:(back,insights=false)=>mountNutrition({node,add,button,primary,...partnerNutrition,openSheet,closeSheet:()=>sheet.close(),isSheetOpen:()=>sheet.open,back,openInsights:insights}),
  water:()=>openWater({node,add,button,openSheet},'partner'),
  waterCard:insights=>waterCard({node,add,button,openSheet},'partner',insights),openSheet,toast,

 };
}
function ownerBackForTool(){
 if(!sheet.open)return false;
 const cancel=new Event('cancel',{cancelable:true});if(sheet.dispatchEvent(cancel))sheet.close();return true;
}
function petalsShortcut(){
 return mountPetalsShortcut({settings:data.settings,node,add,button,read:readPetals,open:openPetalStreak});
}
let nutritionReturn='Tools',nutritionDraft=null;
function openNutrition(from='Tools',draft=null){
 if(stopPartnerPreview||isPartnerView()||(draft&&!nutritionVisible(data.settings)))return;
 nutritionReturn=from;nutritionDraft=draft;page('Nutrition');
}
function openNutritionDraft(draft){
 if(route==='Ask')keepLoomChatDraft(chatState);
 openNutrition(route,{...draft,day:draft.day||today()});
}
function showNutrition(){
 const draft=nutritionDraft;nutritionDraft=null;
 const view=mountNutrition({node,add,button,primary,read:readNutrition,enable:setNutritionEnabled,
  available:nutritionVisible(data.settings),openInsights:nutritionReturn==='Insights',draft,
  save:saveNutritionEntry,remove:removeNutritionEntry,favorite:toggleNutritionFavorite,
  openSheet,closeSheet:()=>sheet.close(),isSheetOpen:()=>sheet.open,back:()=>page(nutritionReturn)});
 const cancel=event=>{if(event.type!=='close'||!sheet.open)view.cancelScan();};
 sheet.addEventListener('close',cancel);sheet.addEventListener('loom:switch-sheet',cancel);
 disposeTools=()=>{view.stop();sheet.removeEventListener('close',cancel);sheet.removeEventListener('loom:switch-sheet',cancel);};
 main.append(view.root);
}
let partnerMarkerSync=null,partnerDateScope=null,expiredPartnerDateScope=null;
const currentPartnerDateScope=()=>partnerDatesVisible(data?.settings)?ownerPartnerMemoryPair()?.slot||null:null;
function privatePartnerDateDays(){
 try{return partnerDateCalendar(ownerPartnerDates(()=>data?.settings).readPrivate())}
 catch{return partnerDateCalendar([])}
}
function resetPartnerDateScope(scope){
 if(partnerDateScope===scope)return;
 partnerDateScope=scope;expiredPartnerDateScope=null;
 partnerDateDays=privatePartnerDateDays();
}
let partnerDateDraft=null, partnerDateDays=partnerDateCalendar([]), partnerDatePoll=0, partnerDateBusy=false;
function openPartnerDateDraft(draft){
 if(!partnerDatesVisible(data?.settings))return;
 if(route==='Ask'&&chatState){keepLoomChatDraft(chatState);}
 if(draft.planning){checkin(today(),'date-plan',draft);return;}
 partnerDateDraft=draft;page('PartnerDates');
}
async function syncPartnerDateMarkers(){
 if(!data||!['Today','Insights'].includes(route)||document.querySelector('dialog[open]')||document.hidden||partnerDateBusy)return;
 // Cache only day flags in memory. Titles, notes and the partner code never go to AI or health storage.
 const scope=currentPartnerDateScope();
 resetPartnerDateScope(scope);
 partnerDateBusy=true;
 try{
  const rows=await ownerPartnerDates(()=>data?.settings).read();
  if(currentPartnerDateScope()===scope&&partnerDatesVisible(data?.settings))partnerDateDays=partnerDateCalendar(rows);
 }catch(error){
  if(error?.code==='expired'&&currentPartnerDateScope()===scope){
   expiredPartnerDateScope=scope;partnerDateDays=privatePartnerDateDays();
  }
  throw error;
 }
 finally{
  partnerDateBusy=false;
  if(['Today','Insights'].includes(route)&&!document.querySelector('dialog[open]'))updatePartnerDateMarkers();
 }
}
function updatePartnerDateMarkers(){
 if(!data)return;
 const next=partnerDatesVisible(data.settings)?partnerDateDays:partnerDateCalendar([]);
 const old=data.partnerDateDays;
 const changed=old?.signature!==next.signature;
 Object.defineProperty(data,'partnerDateDays',{value:next,enumerable:false,configurable:true});
 if(changed&&next.size+(old?.size||0)>0)render();
}
function queuePartnerDateMarkers(){
 clearTimeout(partnerDatePoll);
 if(!['Today','Insights'].includes(route))return;
 const scope=currentPartnerDateScope();resetPartnerDateScope(scope);
 if(data&&partnerDatesVisible(data.settings))Object.defineProperty(data,'partnerDateDays',
  {value:partnerDateDays,enumerable:false,configurable:true});
 if(scope)partnerMarkerSync?.wake();
 else partnerDatePoll=setTimeout(()=>syncPartnerDateMarkers().catch(()=>{}),400);
}
let partnerDateBack=()=>false;
let memoryRuntime=null, memoryBack=()=>false, memoryWidgetOpen=()=>{}, launchMemoryDestination=null;
function ownerMemoryRuntime(){return memoryRuntime ||= makePartnerMemoryRuntime({role:'owner',getPair:()=>!data||data.settings.demo||stopPartnerPreview?null:ownerPartnerMemoryPair()})}
function showPartnerMemories(){
 const view=mountPartnerMemories({runtime:ownerMemoryRuntime(),destination:launchMemoryDestination,onBack:()=>page('Tools'),onConnect:()=>page('Partner')});
 launchMemoryDestination=null;memoryBack=view.handleBack;memoryWidgetOpen=view.openFromWidget;disposeTools=view.stop;main.append(view.root);
}
function showPartnerDates(){
 const tracker=ownerPartnerDates(()=>data?.settings);
 const draft=partnerDateDraft;partnerDateDraft=null;
 const view=mountPartnerDates({node,add,button,primary,today,draft,back:()=>page('Tools'),...tracker});
 partnerDateBack=view.handleBack;disposeTools=()=>{view.stop();partnerDateBack=()=>false;};main.append(view.root);
}
function showTools(){
 const {root:view,stop}=mountTools({...toolPrivacy(),node,add,button,openMeditation,
  openNight:()=>openNightSounds('Tools'),openGames,openNutrition:nutritionVisible(data.settings)?()=>openNutrition():null,openPetals:petalsAllowed(data.settings)?openPetalStreak:null,openWater:!data.settings.demo&&!data.settings.discreet?()=>openWater({node,add,button,openSheet}):null,openDates:partnerDatesVisible(data.settings)?()=>page('PartnerDates'):null,openMemories:!data.settings.demo?()=>page('PartnerMemories'):null,openBook:!data.settings.demo&&!data.settings.discreet?openDailyBook:null,openWishlist:!data.settings.demo&&!data.settings.discreet?openWishlist:null,openHome:()=>openLoomHome(),openSettings:()=>page('Settings')});
 const ask=button('',event=>enterLoomChat('guide',{anchor:event.currentTarget,resume:true}),'tools-ask');
 ask.id='tools-ask-loom';ask.setAttribute('aria-label','Ask Pia');
 add(ask,Object.assign(node('img'),{src:resolveMascotAppearance(data,selected).src,alt:'',width:35,height:35}),node('span','Ask Pia'));
 view.querySelector('.loom-tool-settings')?.before(ask);
 disposeTools=stop;main.append(view);
}
function formSheet(k,t,build){const f=node('form'),err=node('p','','error');err.setAttribute('role','alert');openSheet(k,t,f);build(f,err)}
function submit(f,text,run,err){const b=node('button',text,'primary');b.type='submit';f.append(err,b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;err.textContent='';try{await run(new FormData(f))}catch(ex){err.textContent=ex.message}finally{b.disabled=false}}}

const tabNames=['Today','Insights','Guides','Journal','Tools'];
const tabFor=r=>({Appearance:'Tools',PartnerDates:'Tools',PartnerMemories:'Tools',Nutrition:'Tools',Pills:'Insights',Patterns:'Insights',Calendar:'Insights',Messages:'Guides',Support:'Guides',Partner:'Tools',Settings:'Tools'})[r]||r;
function page(next,noFocus=false){if(next==='Pills'&&route==='Insights')pillsDay=today();clearTimeout(toastTimer);live.classList.remove('shown');const prior=route;if(prior==='DailyBook'&&next!==prior){ownerBookRoute?.stop();ownerBookRoute=null;}if(prior==='HomePets'&&next!==prior){ownerNestRoute?.stop();ownerNestRoute=null;}if(prior==='GuideReader'&&next!==prior){disposeReader();disposeReader=()=>{};}if(prior==='Checkin'&&next!==prior){disposeCheckin();disposeCheckin=()=>{};}route=next;if(sheet.open)sheet.close();queuePartnerDateMarkers();render();window.scrollTo(0,0);if(!noFocus&&next!=='Setup'&&next!=='GuideReader'&&next!=='Checkin')main.focus({preventScroll:true});
 if(prior!==next){
  const still=['GuideReader','Ask','Checkin','NightSounds','HomePets','DailyBook','Appearance'];
  if(still.includes(prior)||still.includes(next)){cancelViewMotion(main);return}
  const delta=tabNames.indexOf(tabFor(next))-tabNames.indexOf(tabFor(prior));
  viewMotion(main,(document.documentElement.dir==='rtl'?-1:1)*(Math.sign(delta)||1),tabs.querySelector('[aria-current=page] .tab-glyph'));
 }
}
function section(k,t,...rest){return add(node('section',null,'panel'),node('p',k,'eyebrow'),node('h2',t),...rest)}
const dockMotion=matchMedia('(prefers-reduced-motion: reduce)');
let centerScrollFrame=0;
const scrollEase=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
function updateCenterSticker(){
 centerScrollFrame=0;
 if(document.documentElement.dataset.loomPartner||tabs.hidden||tabs.dataset.layout!=='center')return;
 const y=Math.max(0,window.scrollY),home=route==='Today';
 const still=dockMotion.matches||document.documentElement.dataset.reduced==='true';
 const available=Math.max(0,document.documentElement.scrollHeight-innerHeight);
 const limit=Math.min(132,available)||132,begin=Math.min(10,limit*.17);
 const set=(name,n)=>{const value=String(Math.round(n*1000)/1000);if(tabs.style.getPropertyValue(name)!==value)tabs.style.setProperty(name,value)};
 set('--loom-center-scroll',!home?1:still?Number(y>=Math.min(68,limit)):scrollEase((y-begin)/Math.max(1,limit-begin)));
 const fade=!home?1:still?Number(y>Math.min(18,limit*.4)):scrollEase((y-Math.min(6,limit*.12))/Math.min(56,limit*.8));
 const more=main.querySelector('.loom-today-more');
 if(more){const visible=String(y>=Math.min(12,limit*.55));if(more.dataset.revealed!==visible)more.dataset.revealed=visible}
 set('--loom-center-prompt-alpha',1-fade);
 const prompt=tabs.querySelector('.loom-center-prompt');
 if(prompt){
  const hide=fade>=1||!prompt.textContent;
  if(hide&&document.activeElement===prompt)tabs.querySelector('.loom-center-tab')?.focus({preventScroll:true});
  prompt.hidden=hide;
 }
}
function queueCenterSticker(){if(!centerScrollFrame)centerScrollFrame=requestAnimationFrame(updateCenterSticker)}
window.addEventListener('scroll',queueCenterSticker,{passive:true});
dockMotion.addEventListener('change',queueCenterSticker);
function renderNav(){
 const mobile=!loomDesktop.matches,layout=mobile?(route==='Today'?'center':'mobile'):'rail';
 const order=mobile?['Insights','Guides','Today','Journal','Tools']:tabNames;
 // Today changes the center artwork, not the mobile controls or their selection track.
 const frame=mobile?'mobile':'rail';
 tabs.dataset.layout=layout;
 if(tabs.dataset.frame!==frame){
  tabs.dataset.frame=frame;
  const rail=node('span',null,'tab-track');rail.setAttribute('aria-hidden','true');
  tabs.replaceChildren(rail);
  for(const name of order){
   const b=button('',()=>{
    if(name!==route){page(name);return}
    if(b.classList.contains('loom-center-tab')){b.focus({preventScroll:true});main.querySelector('.bloom-garden .bloom-stage')?.click();}
   },'tab');
   b.dataset.tab=name;
   b.setAttribute('aria-label',name);
   add(b,tabIcon(name),node('span',name));
   tabs.append(b);
  }
  if(mobile)tabs.append(Object.assign(node('button',null,'quiet loom-center-prompt'),{type:'button',hidden:true,id:'loom-center-prompt'}));
 }
 const todayButton=tabs.querySelector('[data-tab=Today]'),center=layout==='center';
 if(todayButton.classList.contains('loom-center-tab')!==center){
  const label=todayButton.lastElementChild;
  todayButton.classList.toggle('loom-center-tab',center);
  if(center){
   todayButton.id='loom-center-tab';
   const poster=Object.assign(node('img',null,'loom-center-art'),{alt:'',width:144,height:144,draggable:false});
   // Keep this tiny fixed-position portrait on the original image. Live layered
   // canvases remain on the full-size mascot and check-in, where they animate.
   const stage=add(node('span',null,'loom-center-hit'),poster);
   todayButton.replaceChildren(stage,label);
  }else{
   todayButton.removeAttribute('id');
   todayButton.setAttribute('aria-label','Today');
   todayButton.replaceChildren(tabIcon('Today'),label);
  }
 }
 const current=tabFor(route==='Checkin'?(checkinState?.from==='Ask'?chatState?.source:checkinState?.from)||'Today':isLoomChatPanel()?(chatState?.source||'Guides'):route),ix=order.indexOf(current);
 tabs.style.setProperty('--tab-step',String((document.documentElement.dir==='rtl'?-1:1)*Math.max(0,ix)));
 tabs.querySelector('.tab-track').hidden=ix<0;
 for(const b of tabs.querySelectorAll('.tab')){
  b.setAttribute('aria-current',b.dataset.tab===current?'page':'false');
  if(b.classList.contains('loom-center-tab')){
   b.setAttribute('aria-label',route==='Today'?'Today: check in with Pia':'Today');
   const art=b.querySelector('img'),src=resolveMascotAppearance(data,selected).src;
   if(art.getAttribute('src')!==src)art.src=src;
  }
 }
 const prompt=tabs.querySelector('.loom-center-prompt');
 if(prompt&&route!=='Today'){prompt.hidden=true;prompt.onclick=null;prompt.textContent=''}
 queueCenterSticker();
}
loomDesktop.addEventListener('change',()=>{
 if(!data||stopPartnerPreview||tabs.hidden||['Ask','Checkin'].includes(route))return;
 const y=window.scrollY;
 if(route==='Today')render();else renderNav();
 window.scrollTo(0,y);
});
function showToday(){
 const now=today(),discreet=data.settings.discreet,log=data.entries[selected],d=M.cycle(data,selected),pack=M.packDay(data,selected),p=M.periodOn(data,selected),pill=data.settings.mode==='pill',pastOrToday=selected<=now;
 const selectedLabel=M.pretty(selected,{weekday:'long',month:'short',day:'numeric'});
 const visit=(date,{focus=true,details=false}={})=>{
  selected=date;render();
  const target=typeof focus==='string'?document.getElementById(focus):focus?main.querySelector('.bloom-week [aria-pressed=true]'):null;
  target?.focus({preventScroll:true});
  if(details&&!discreet)openSheet('YOUR DAY',M.pretty(date,{weekday:'long',month:'long',day:'numeric'}),dayDetails({data,node,add,button,primary,checkin,periodEditor},date));
 };
 const weekPanel=mountWeekCalendar({data,selected,now,node,add,button,visit});
 const welcome=loomPresence(data,new Date());
 const hero=title(M.pretty(now,{weekday:'long',month:'short',day:'numeric'}),welcome.greet);hero.classList.add('greeting','bloom-greeting');
 const h=hero.querySelector('h1');
 if(!discreet&&!data.settings.demo)casualGreetingDeck(now).then(deck=>{
  if(!deck||!h.isConnected||route!=='Today'||data.settings.discreet||data.settings.demo||today()!==now)return;
  h.textContent=loomPresence(data,new Date(),{generated:deck}).greet;
 }).catch(()=>{});
 const viewing=selected!==now?add(node('p',null,'home-viewing'),node('span','Viewing '+selectedLabel),button('Back to today',()=>visit(now),'quiet')):null;
 const dose=data.pills[selected];
 const hormone=cycleMedicationForDates(data,selected);
 const status=pill?(pack?'Pack day '+pack.day:'No pack yet'):(p?.kind==='bleeding'?'Bleeding logged':hormone?'Calendar estimate paused':d?(p&&p.kind==='period'?'Period · Day ':'Cycle day ')+d.day:'No period logged');
 const detail=pill?(pack?pack.p.name+' · '+(pack.scheduled?(selected>now?'Scheduled':state(dose)):'No pill scheduled'):null):(hormone?'Medication context can make cycle timing unreliable.':d?'Started '+M.pretty(d.start):null);
 const pillAction=selected>now?'Review schedule':pack?(pack.scheduled?'Check in with Pia':'Review schedule'):'Set up with Pia';
 const openPill=()=>{if(pastOrToday&&(!pack||pack.scheduled)){checkin(selected,'pill');return}pillsDay=selected;page('Pills')};
 const openDates=()=>pastOrToday?periodEditor(p,selected):periodEditor(null,now);
 const {mood,form,src,skin,phase:cyclePhase}=resolveMascotAppearance(data,selected);
 const summary=discreet?null:section(pill?'PILL STATUS':'CYCLE',status,detail&&node('p',detail,'muted bloom-summary-detail'),
  add(node('div',null,'bloom-summary-actions'),primary(pill?pillAction:!pastOrToday?'Log today':p?(p.kind==='bleeding'?'Edit bleeding dates':'Edit period dates'):hormone?'Log bleeding':'Log period',pill?openPill:openDates),
   pill?null:button('Cycle history',history,'quiet bloom-history')));
 if(summary){
  summary.classList.add('bloom-summary');
  if(!detail)summary.classList.add('bloom-summary-empty');
  if(pill){
   summary.classList.add('pill-checkin-tile');
   summary.append(floralIcon('pill','bloom-summary-glyph'));
  }else{
   const art=p?.kind==='bleeding'?'bleeding':hormone?'paused':cyclePhase||'neutral';
   const glyphs={period:'cycle-poppy',follicular:'cycle-tulip',ovulation:'cycle-peony',luteal:'cycle-cosmos',bleeding:'flow',paused:'cycle-paused',neutral:'cycle'};
   summary.dataset.cycleArt=art;
   summary.append(floralIcon(glyphs[art],'bloom-summary-glyph bloom-cycle-glyph'));
  }
 }
 const openCheckin=()=>checkin(pastOrToday?selected:now);
 const forYou={data,node,add,button,article};
 const insightsCard=renderDailyForYou(forYou,now,true),featuredCard=renderFeaturedForYou(forYou,now,true);
 const garden=node('section',null,'garden bloom-garden');
 if(cyclePhase)garden.dataset.phase=cyclePhase;
 if(!discreet&&(mood||log?.energy))garden.dataset.aura=mood?mood.toLowerCase().replace(/\s+/g,'-'):'logged';
 const pillDue=pill&&pack?.scheduled&&!dose&&selected===now;
 const askSymptoms=!discreet&&!pill&&selected===now&&!Array.isArray(log?.symptoms);
 const moodSpeech=new Map([['Happy','I’m feeling bright with you.'],['Steady','I’m taking a slow breath with you.'],['Tender','I’m here for a gentle moment.'],['Low energy','I’m keeping it quiet with you.']]).get(mood);
 const speech=discreet?'I’m here whenever you want to check in.':selected!==now?(pastOrToday?'Want to check in for '+M.pretty(selected,{weekday:'long',day:'numeric',month:'short'})+'?':'Let’s check in for today.'):pillDue?'Pill scheduled today — tap me when you’ve taken it.':askSymptoms?'How are you feeling today?':!log&&d&&!pill&&!hormone?'Cycle day '+d.day+' — how’s your energy or mood today?':mood?(moodSpeech||'I’m here with you.')+' Want to add a note?':'I’m glad you’re here. How are you feeling today?';
 garden.dataset.form=form;
 const tapTarget=pillDue?()=>checkin(now,'pill'):openCheckin;
 const speechAction=tapTarget;
 const prompt=tabs.querySelector('.loom-center-prompt');
 if(prompt&&route==='Today'){
  const notes={Happy:'What made you smile?',Steady:'What would you keep from today?',Tender:'Want to get something off your chest?',
   'Low energy':'One line about today?',Overwhelmed:'Want to put it into words?',Frustrated:'Want to write about it?'};
  const available=!discreet&&!data.settings.demo;
  const write=available&&selected===now&&Boolean(mood);
  prompt.textContent=!available?'Ready to check in?':write?((Object.hasOwn(notes,mood)?notes[mood]:'Want to write a little?')):
   pillDue?'Ready to log your pill?':selected!==now?(pastOrToday?'Check in for '+M.pretty(selected)+'?':'Check in for today?'):'How are you feeling?';
  prompt.onclick=e=>{e.currentTarget.focus({preventScroll:true});if(write)checkin(now,'journal');else tapTarget()};
  queueCenterSticker();
 }
 const b=button(speech,speechAction,'speech');b.setAttribute('aria-label','Check in with Pia. '+speech);
 const stage=button('',tapTarget,'bloom-stage');stage.setAttribute('aria-label','Check in with Pia');
 const canvas=Object.assign(node('canvas'),{width:480,height:480,hidden:true});canvas.setAttribute('aria-hidden','true');
 const art=Object.assign(node('img'),{src,alt:''});
 const shadow=node('span',null,'bloom-ground');shadow.setAttribute('aria-hidden','true');
 const aura=garden.dataset.aura?add(node('span',null,'bloom-aura'),node('i'),node('i'),node('i')):null;
 if(aura)aura.setAttribute('aria-hidden','true');
 add(stage,shadow,aura,canvas,art);add(garden,b,stage);
 const dock=button('',speechAction,'loom-dock loom-home-dock');
 dock.hidden=true;dock.setAttribute('aria-label','Check in with Pia. '+speech);
 dock.append(node('span',speech,'loom-dock-message'),Object.assign(node('img'),{src:art.src,alt:'',width:64,height:64}));
 const more=add(node('section',null,'loom-today-more'),Object.assign(node('h2','A quiet moment'),{id:'loom-today-more-title'}));
 more.setAttribute('aria-labelledby','loom-today-more-title');
 const moreItems=node('div',null,'loom-today-more-actions');
 const personal=petalsAllowed(data.settings);
 for(const [id,name,icon,activate] of [
  personal&&['write','Write a note','journal',()=>checkin(now,'journal')],
  ['meditate','Meditate','today',openMeditation]
 ].filter(Boolean)){
  const action=button('',activate,'quiet loom-today-more-action');
  action.dataset.todayAction=id;
  add(action,floralIcon(icon),node('span',name),floralIcon('next'));
  moreItems.append(action);
 }
 more.append(moreItems);
 const player=mountNightNowPlaying({node,add,button,open:()=>openNightSounds('Today')});
 const pairMood=mountRoleMoodCard({role:'owner',settings:data.settings,readOwn:()=>data.entries[today()]?.mood,onLog:()=>checkin(today(),'mood')});
 disposeTools=()=>{player.dispose();pairMood.stop()};
 const dailyInsight=renderDailyInsight(ownerDailyInsight(data,now),node,add);
 const quiz=!discreet&&(linkedDailyQuiz('owner',data.settings)||createCouplesQuiz({role:'owner',scope:'device-main',sample:data.settings.demo}));

 const together=personal&&add(node('section',null,'home-together'),pairMood.root,dailyBookCard('owner',openDailyBook,true));
 const reading=add(node('details',null,'home-library'),node('summary','More to read'),insightsCard,featuredCard);
 add(main,hero,weekPanel,viewing,summary,garden,together,player.root,dailyInsight,personal&&waterCard({node,add,button,openSheet}),quiz,more,reading,dock);
 queueCenterSticker();
 if(loomDesktop.matches){
  disposeMascot=mountMascot(stage,()=>mood,()=>data.settings.reduced,{getSkin:()=>skin});
  disposeSticker=connectSticker({stage,dock,bubble:b,onReduce:()=>data.settings.reduced});
 }
}
function periodEditor(p,date=today()){const now=today();formSheet('CALENDAR',p?'Edit recorded dates':'Log dates',(f,err)=>{
  f.append(node('p','Use the same start and end for a single day.','muted'));
  f.append(node('p','Choose how to record these dates. Pill-break bleeding and spotting are not used as natural period starts.','muted'));
  const start=field('date','start',p?.start||date,{max:now,required:true}),end=field('date','end',p?.end||date,{max:now,required:true});
  const flow=periodFlow(label,p?.flow);
  start.onchange=()=>{if(end.value<start.value)end.value=start.value;updateKind()};
  const type=node('select');type.name='kind';type.required=true;for(const [v,t] of [['','Choose the type of bleeding'],['period','Natural period'],['bleeding','Other bleeding (pill-break, spotting, or unsure)']]){const o=node('option',t);o.value=v;type.append(o)}let kindChosen=Boolean(p);type.onchange=()=>{kindChosen=true;flow.update(type.value)};
  const updateKind=()=>{if(!kindChosen)type.value=cycleDateKind(data,start.value||date,end.value||date)??'';flow.update(type.value)};
  end.onchange=updateKind;type.value=p?.kind??cycleDateKind(data,date)??'';
  f.append(label('Start date',start),label('Last recorded day',end),label('Record as',type),flow.root);flow.update(type.value);
  submit(f,'Save dates',v=>save(x=>M.periodRecord(x,{id:p?.id||crypto.randomUUID(),start:v.get('start'),end:v.get('end'),kind:v.get('kind'),flow:flow.read()},now),'Dates saved',{close:true,journalLog:true}),err);
  if(p)f.append(button(cycleMedicationForDates(data,date)?'Log separate bleeding':'Log a separate period',()=>periodEditor(null,''),'quiet'),button('Remove dates…',()=>confirmSheet('Remove these dates?', 'This removes only this date range. Check-ins and pill entries stay.',()=>save(x=>x.periods=x.periods.filter(s=>s.id!==p.id),'Dates removed',{close:true})),'danger'));
 })}
let checkinState=null,checkinSequence=0;
function checkin(date,topic,initialPlan=null){
 if(route==='Checkin'){
  if(checkinState?.minimized){
   if(checkinState.date===date&&checkinState.topic===topic){checkinState.minimized=false;layoutCheckin();main.querySelector('#talk-question')?.focus({preventScroll:true});}
   else{checkinState.date=date;checkinState.topic=topic;checkinState.minimized=false;disposeCheckin();main.querySelector('.loom-checkin-window')?.remove();showCheckin();}
  }
  return;
 }
 const trigger=sheet.open?modalReturn:document.activeElement;
 checkinState={date,topic,initialPlan,from:route,trigger,scrollY:window.scrollY,token:++checkinSequence};
 try{window.history.pushState({...window.history.state,loomCheckin:checkinState.token},'');}catch{}
 page('Checkin',true);
 if(loomDesktop.matches)window.scrollTo(0,checkinState.scrollY);
}
function checkinBusy(){return !!main.querySelector('.checkin-page[aria-busy=true]')}
function returnFromCheckin(){
 const state=checkinState;if(route!=='Checkin'||!state)return;
 if(checkinBusy()){state.returnWhenReady=true;return;}
 checkinState=null;page(state.from,true);
 window.scrollTo(0,state.scrollY);
 requestAnimationFrame(()=>{
  if(route!==state.from)return;
  const prior=state.trigger, id=prior?.id, label=prior?.getAttribute('aria-label');
  const target=(id&&document.getElementById(id))||(label&&Array.from(main.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===label))||
   (prior?.classList.contains('speech')&&main.querySelector('.speech'))||main;
  if(!target.hidden&&target.tabIndex!==-1)target.focus({preventScroll:true});else main.focus({preventScroll:true});
 });
}
function exitCheckin(){
 if(!checkinState||checkinState.leaving||checkinBusy())return;
 if(window.history.state?.loomCheckin===checkinState.token){checkinState.leaving=true;window.history.back();}else returnFromCheckin();
}
window.addEventListener('popstate',()=>{if(route==='Checkin'&&window.history.state?.loomCheckin!==checkinState?.token)returnFromCheckin()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&route==='Checkin'&&!sheet.open){e.preventDefault();if(main.dataset.checkinLayout==='panel')checkinState?.minimize?.();else exitCheckin()}});
function chatIcon(label,kind,handler){
 const icons={expand:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',restore:'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5',history:'M3.5 11a8.5 8.5 0 1 1 2.1 6M3.5 5v6h6m3-3v4l2.8 1.7'};
 const ns='http://www.w3.org/2000/svg',ico=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 ico.setAttribute('viewBox','0 0 24 24');ico.setAttribute('aria-hidden','true');ico.append(path);path.setAttribute('d',icons[kind]);
 const b=add(button('',handler,'quiet loom-chat-icon'),ico);b.title=label;b.setAttribute('aria-label',label);
 b.updateIcon=(name,label)=>{path.setAttribute('d',icons[name]);b.title=label;b.setAttribute('aria-label',label);};return b;
}
function chatVeil(close){const v=node('div',null,'loom-chat-veil');v.setAttribute('aria-hidden','true');v.onclick=close;return v;}
function layoutCheckin(){
 const state=checkinState;if(!state||route!=='Checkin')return;
 const desktop=loomDesktop.matches;
 if(!desktop)state.minimized=false;
 const mode=desktop?(state.expanded?'expanded':state.minimized?'minimized':'panel'):'page';
 main.dataset.checkinLayout=mode;
 const background=main.querySelector('.loom-checkin-background'),panel=main.querySelector('.loom-checkin-window');
 tabs.hidden=!desktop||mode==='expanded';tabs.inert=mode==='panel';
 if(!tabs.hidden)renderNav();
 if(background){background.hidden=mode==='page'||mode==='expanded';background.inert=mode==='panel';}
 if(panel){panel.hidden=mode==='minimized';panel.toggleAttribute('aria-modal',mode==='panel');if(mode==='panel')panel.setAttribute('aria-modal','true');}
 const size=main.querySelector('.loom-checkin-size');if(size)size.updateIcon(state.expanded?'restore':'expand',state.expanded?'Restore check-in window':'Expand check-in');
 const veil=main.querySelector('.loom-chat-veil');if(veil)veil.hidden=mode!=='panel';
}
function showCheckin(){
 const state=checkinState;if(!state)return;
 let background=main.querySelector('.loom-checkin-background');
 if(!background&&loomDesktop.matches){
  const source=state.from==='Ask'?(chatState?.source||'Guides'):tabFor(state.from);
  const sec={data,main,selected,setDate:s=>selected=s,selectedToday:today,render,page,node,add,button,primary,section,title,checkin,periodEditor,history,openSheet,save,toast,sourceLink,exportData,goals};
  ({Journal:journal,Guides:insights,Insights:()=>showInsightsDashboard(sec),Today:showToday,Pills:pills}[state.from]||{Insights:()=>showInsightsDashboard(sec),Guides:insights,Journal:journal}[source]||showToday)();
  background=node('section',null,'loom-checkin-background');background.dataset.source=source;
  background.append(...main.childNodes);main.append(background);
 }
 const panel=node('div',null,'loom-checkin-window');panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','loom-checkin-title');main.append(panel);
 const minimize=()=>{
  background??=main.querySelector('.loom-checkin-background');
  if(checkinBusy()||!background)return;
  state.expanded=false;state.minimized=true;layoutCheckin();
  const id=state.trigger?.id,label=state.trigger?.getAttribute('aria-label');
  const anchor=(id&&document.getElementById(id))||(label&&[...background.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===label))||background.querySelector('.loom-dock,.bloom-stage')||background;
  window.scrollTo(0,state.scrollY);anchor.focus({preventScroll:true});
 };state.minimize=minimize;
 const oldVeil=main.querySelector('.loom-chat-veil');if(oldVeil)oldVeil.remove();
 main.insertBefore(chatVeil(minimize),panel);
 const expand=chatIcon('Expand check-in','expand',()=>{state.expanded=!state.expanded;layoutCheckin();if(!state.expanded)window.scrollTo(0,state.scrollY);});expand.classList.add('loom-checkin-size');
 const controls=add(node('div',null,'loom-checkin-controls'),expand);
 layoutCheckin();
 disposeCheckin=launchCheckin(state.date,{main:panel,sheet,node,button,primary,add,save,field,label,getData:()=>data,moodShareScope:()=>moodShareScope('owner',data.settings),confirmSheet,packEditor,controls,openMeditation,openNutritionDraft,connectAi:openAiConnection,datePlanning:(state.from==='Today'||state.topic==='date-plan')&&partnerDatesVisible(data.settings)?{
   initial:state.initialPlan,scope:()=>ownerPartnerDates(()=>data?.settings).pairScope(),
   save:async(record,scope)=>{
    if(!data||!partnerDatesVisible(data.settings))throw Error('Date planning isn’t available in this view.');
    const saved=await ownerPartnerDates(()=>data?.settings).save(record,undefined,{scope,privateOnly:!scope});
    partnerDateDays=partnerDateCalendar(saved);
   }
  }:null,saveDateMarkers:async (date,marks)=>{data=await saveCalendarMarks(date,marks);reconcileOwnerLogReminders();void syncPartnerSharing(data)},
  openUnderstandingGuide:id=>article(id,'From your chat with Pia'),onExit:exitCheckin,onSettled:()=>{if(checkinState===state&&state.returnWhenReady)returnFromCheckin()}},state.topic);
 layoutCheckin();
 panel.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||main.dataset.checkinLayout!=='panel'||sheet.open)return;
  const stops=[...panel.querySelectorAll('button,input,textarea,a[href],summary')].filter(el=>!el.disabled&&el.getClientRects().length);
  if(e.shiftKey&&document.activeElement===stops[0]){e.preventDefault();stops.at(-1)?.focus()}
  else if(!e.shiftKey&&document.activeElement===stops.at(-1)){e.preventDefault();stops[0]?.focus()}
 });
}
loomDesktop.addEventListener('change',()=>{
 if(route!=='Checkin'||!checkinState)return;
 if(loomDesktop.matches&&!main.querySelector('.loom-checkin-background')){
  const panel=main.querySelector('.loom-checkin-window');if(!panel)return;
  const state=checkinState,focus=document.activeElement,veil=main.querySelector('.loom-chat-veil');panel.remove();veil?.remove();
  const source=tabFor(state.from==='Ask'?(chatState?.source||'Guides'):state.from);
  const sec={data,main,selected,setDate:s=>selected=s,selectedToday:today,render,page,node,add,button,primary,section,title,checkin,periodEditor,history,openSheet,save,toast,sourceLink,exportData,goals};
  ({Journal:journal,Guides:insights,Insights:()=>showInsightsDashboard(sec),Today:showToday}[source]||showToday)();
  const b=node('section',null,'loom-checkin-background');b.dataset.source=source;b.append(...main.childNodes);main.append(...[b,veil,panel].filter(Boolean));focus?.focus({preventScroll:true});
 }
 layoutCheckin();
});
function history(){const s=M.cycleStats(data),summary=add(node('dl',null,'metrics'),node('dt','Last cycle length'),node('dd',s.last===null?'Not enough dates':s.last+' days'),node('dt','Last recorded period'),node('dd',s.length===null?'No dates':s.length+' days'),node('dt','Recorded cycle lengths'),node('dd',s.range?s.range[0]+'–'+s.range[1]+' days':'Not enough dates'));
 const rows=node('div',null,'stack');for(const p of data.periods)rows.append(button(M.pretty(p.start)+' – '+M.pretty(p.end)+' · '+(p.kind==='period'?'Period':'Bleeding'),()=>periodEditor(p),'row-button'));
 openSheet('YOUR CALENDAR','Cycle history',node('p','Based on your saved dates. No medical labels or predictions.','muted'),summary,primary('Log earlier dates',()=>periodEditor(null,selected<=today()?selected:today())),button('Open month calendar',()=>{page('Insights');main.querySelector('.calendar-jump')?.click()}),rows)}
function pills(){const now=today(),day=pillsDay,pack=M.packDay(data,day),newest=data.packs[0],p=pack?.p||newest;
 main.append(backArrow(button,()=>page('Insights'),'Back to Insights'),title('PILLS','Your pill record','Track the schedule you’ve confirmed from your own pack.'));
 const fields=add(node('div',null,'toolbar'),primary(p?'Add a new pack':'Set up a pack',()=>packEditor()),p&&button('Edit '+p.name,()=>packEditor(p)),button('Reminder',reminder));
 main.append(fields);
 const product=!data.settings.demo&&pillLabel(data.settings.profile?.pillProduct);
 if(product)main.append(section('SAVED PILL',product.name,node('p',product.ingredients),node('p',product.type+' · '+product.market+' label','muted'),node('p',cycleEffectInfo(product.cycleEffect,product)?.message,'muted'),sourceLink('Open the official product label',product.source),button('Edit saved pill',()=>personalize(true),'quiet')));
 if(p){const grid=node('div',null,'blister');for(let i=0;i<p.count+p.breakDays;i++){const k=M.shift(p.start,i),v=data.pills[k],b=button(String(i+1)+(v==='taken'?' ✓':v==='skipped'?' –':''),()=>{pillsDay=k;render();main.querySelector('.blister [aria-pressed=true]')?.focus()},'pill-slot '+(v||'')+(i>=p.count?' pause':''));b.setAttribute('aria-pressed',String(day===k));b.setAttribute('aria-label','Pack day '+(i+1)+', '+M.pretty(k)+', '+(i>=p.count?'no pill scheduled':state(v)));grid.append(b)}main.append(section('PACK OVERVIEW',p.name,grid,node('p','✓ Taken · – Skipped · Dashed days have no scheduled pill.','muted')))}
 const picker=field('date','pill-date',day);picker.onchange=()=>{if(M.validDate(picker.value)){pillsDay=picker.value;render();$('pill-date')?.focus()}};picker.id='pill-date';
 const actions=node('div',null,'toolbar');
 if(day<=now&&pack?.scheduled)actions.append(primary(data.pills[day]?'Correct with Pia':'Log with Loom',()=>checkin(day,'pill')));
 if(day!==now)actions.append(button('Today',()=>{pillsDay=now;render()}));
 main.append(section('SELECTED DATE',M.pretty(day),label('Choose date',picker),node('p',pack?(pack.scheduled?state(data.pills[day]):'No pill is scheduled.'):'No pack covers this date.'),actions,button('Missed a pill? Open leaflet or pharmacist help',()=>missed(pack?.p||p))));
 const datePanel=main.lastElementChild;datePanel.classList.add('dose-status');main.insertBefore(datePanel,fields);
 const recent=Object.keys(data.pills).sort().reverse();main.append(section('RECORDED ONLY','Pill history',recent.length?add(node('div',null,'stack'),...recent.map(k=>button(M.pretty(k)+' · '+state(data.pills[k]),()=>{pillsDay=k;page('Pills')},'row-button'))):node('p','No pill entries yet.','muted')))
}
const https=v=>{try{return new URL(String(v)).protocol==='https:'}catch{return false}};
function sourceLink(t,url){const a=node('a',t,'quiet external');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(!navigator.onLine){e.preventDefault();toast('Connect to the internet to open this source.');return}if(onNative()){e.preventDefault();window.LoomAndroid.openSource(url)}};return a}
function missed(p){openSheet('PILL SUPPORT','Check your specific pack',node('p','Loom can’t tell you what dose to take. Follow the official leaflet for the exact product on your pack or contact a pharmacist or prescriber.'),p?.leaflet&&sourceLink('Open the leaflet you saved ↗',p.leaflet),sourceLink('Search UK approved medicine leaflets ↗','https://www.medicines.org.uk/emc/'),node('p','If a leaflet is missing or unclear, use a pharmacist who can confirm your product.','muted'))}
function packEditor(p){
 mountPackChat({pack:p,sheet,node,add,button,primary,openSheet,sourceLink,avatar:resolveMascotAppearance(data,selected).src,onSave:values=>save(x=>{
  if(p){
   const saved=x.packs.find(pack=>pack.id===p.id);
   if(!saved||['name','start','count','breakDays','leaflet','cycleHormonal'].some(k=>saved[k]!==p[k]))throw Error('This saved pack changed. Close setup and open it again.');
  }
  M.packRecord(x,{id:p?.id||crypto.randomUUID(),...values},today());
  x.settings.mode='pill';pillsDay=x.packs.some(y=>y.start<=today()&&M.delta(today(),y.start)<y.count+y.breakDays)?today():values.start;
 },'Pack saved',{close:true})});
}
function reconcileOwnerLogReminders(){
 if(!data||stopPartnerPreview||typeof window.LoomAndroid?.syncLogReminders!=='function')return 'unavailable';
 const day=today(),paused=data.settings.demo||data.settings.discreet;
 return syncLogReminders('owner',{paused,moodLogged:Boolean(data.entries[day]?.mood),
  gamePlayed:Boolean(getDailyGameInsights(day).today),
  cycle:paused||!logReminderSettings('owner').cycle?{}:ownerCycleReminders(data,day)});
}
function reconcileReminder(){
 window.dispatchEvent(new Event('loom:water-settings'));
 if(onNative()&&data&&!data.settings.demo&&window.LoomAndroid.setDoseDate)window.LoomAndroid.setDoseDate(data.pills[today()]?today():'');
 reconcileOwnerLogReminders();
}
function reminder(){
 const native=onNative()&&!data.settings.demo?window.LoomAndroid:null;
 formSheet('REMINDERS','A discreet reminder',(f,err)=>{
  if(data.settings.demo){f.append(node('p','Sample mode does not change real reminders.','muted'));return}
  if(!native){f.append(node('p',"This web build does not schedule background reminders. Use the Android app or your phone's clock.",'muted'));return}
  f.append(node('p','Loom sends a discreet reminder without journal details. Android may deliver it a little later than the time you choose.','muted'));
  const state=node('p','','muted');state.setAttribute('role','status');
  const settings=button('Open Android notification settings',()=>native.notificationSettings?.());
  f.append(state,settings);
  const time=field('time','time',data.settings.reminder||'21:00',{required:true});
  f.append(label('Daily local time',time));
  let pending=null;
  const refresh=()=>{
   const permission=native.permission();
   state.textContent=permission==='allowed'?'Reminder notifications are allowed.':
    permission==='request'?'Tap Enable reminder to ask Android to allow notifications.':
      permission==='channel'?'The Daily reminder channel is off. Turn it on in Android settings.':
        'Notifications are off for Loom. You can turn them on in Android settings.';
   settings.hidden=permission==='allowed'||!native.notificationSettings;
   return permission;
  };
  const enable=async ts=>{
   const result=native.schedule(ts);
   if(result==='permission'){refresh();throw Error('Allow notifications, then enable the reminder.');}
   if(result!=='ok')throw Error('Android could not schedule the reminder.');
   await save(x=>x.settings.reminder=ts,'Reminder enabled',{close:true});
  };
  const changed=e=>{
   if(!f.isConnected||!sheet.open){pending=null;removeEventListener('loom:reminder-permission',changed);return;}
   const permission=refresh();
   if(e.detail!=='result'||pending===null)return;
   const ts=pending;pending=null;
   if(permission==='allowed')enable(ts).catch(ex=>{err.textContent=ex.message});
   else err.textContent='Reminder not enabled. '+(permission==='request'?'Tap Enable reminder to try again.':'Change notification access in Android settings.');
  };
  addEventListener('loom:reminder-permission',changed);
  sheet.addEventListener('close',()=>{pending=null;removeEventListener('loom:reminder-permission',changed);},{once:true});
  refresh();
  submit(f,'Enable reminder',async v=>{
   const ts=String(v.get('time')),permission=refresh();
   if(permission==='allowed'){await enable(ts);return;}
   if(pending!==null)return;
   if(permission==='request'&&typeof native.requestReminderPermission==='function'){
    pending=ts;native.requestReminderPermission();return;
   }
   if(permission==='required'&&typeof native.requestReminderPermission!=='function'){
    await enable(ts);return; // Older APKs start their Android prompt inside schedule().
   }
   throw Error('Open Android notification settings to enable reminders.');
  },err);
  if(data.settings.reminder)f.append(button('Cancel reminder',()=>{pending=null;native.cancel();save(x=>x.settings.reminder=null,'Reminder cancelled',{close:true})}));
 })
}
function confirmSheet(t,copy,action){openSheet('PLEASE CONFIRM',t,node('p',copy),add(node('div',null,'toolbar'),button('Cancel',()=>sheet.close()),button('Confirm',action,'danger')))}
const deviceTheme=matchMedia('(prefers-color-scheme: dark)');
let nativeTheme=null,nowUpdate={state:'idle',version:''},registeredAuto=null;
const automaticUpdates=()=>!data?.settings.demo&&(window.LoomAndroid?.automaticUpdateChecks?.()??Boolean(data?.settings.autoCheck));
async function setAutomaticUpdates(enabled){
 const native=window.LoomAndroid;
 if(typeof native?.automaticUpdateChecks==='function'){native.setAutomaticUpdateChecks(enabled);return;}
 if(data)await save(x=>x.settings.autoCheck=enabled,'Update preference saved');
}
function applyTheme(){if(!data||document.documentElement.hasAttribute('data-loom-partner'))return;const choice=data.settings.theme||'system', dark=choice==='dark'||(choice==='system'&&(window.LoomAndroid?.systemDark?.()??deviceTheme.matches));
 document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name=theme-color]').content=dark?'#1a101b':'#f9f4ea';
 if(!data.settings.demo)try{if(localStorage.getItem('loom-appearance')!==choice)localStorage.setItem('loom-appearance',choice)}catch{}
 if(nativeTheme!==dark&&window.LoomAndroid?.setDarkTheme){nativeTheme=dark;window.LoomAndroid.setDarkTheme(dark)}
}
deviceTheme.addEventListener('change',applyTheme);applyTheme();
function refreshUpdateUI(){
 const native=window.LoomAndroid,status=$('loom-update-state'),get=$('loom-update-download'),install=$('loom-update-install'),check=$('loom-update-check');
 if(!status)return;
 const version=nowUpdate.version||native?.availableVersion?.()||'',label=version?'Loom '+version+(native?.availableIsPreview?.()?' (test release)':''):'This update';
 const state=nowUpdate.state,nativeStage=native?.updateDownloadState?.()||'idle';
 const busy=['checking','downloading','installing'].includes(state)||['downloading','installing'].includes(nativeStage);
 const ready=!!version&&nativeStage==='ready';
 status.textContent=({
  idle:'Loom checks official GitHub releases for app updates.',checking:'Checking for an update…',
  available:label+' is available.',current:'You’re up to date on this release channel.',
  'no-release':'No published APK was found on this release channel.',
  error:'Couldn’t check for updates. Try again when you’re connected.',
  'rate-limited':'Loom checked recently. Try again in a few seconds.',
  downloading:'Downloading and verifying '+label+'…',
  ready:label+' is ready. Android will ask before installing.',
  installing:'Verifying the update for Android…',
  offline:'Connect to the internet to download the update.',
  metered:'Download paused on a metered connection. You can use Wi‑Fi, or choose to download anyway.',
  'download-error':'Couldn’t download the update. Try again when your connection is stable.',
  invalid:'Loom couldn’t verify this APK and won’t install it.',
  permission:'Allow app installs from Loom in Android Settings, then return and tap Install update again.',
  'install-error':'Couldn’t open the Android installer. You can try again.'
 })[state]||'Check official GitHub releases for a newer version.';
 if(get)get.hidden=!version||ready||busy;
 if(install)install.hidden=!ready||busy;
 if(check)check.disabled=busy;
}
function checkUpdates(manual=false){
 const native=window.LoomAndroid;if(!native?.checkForUpdates||native.updatesSupported?.()===false||(!data&&!inPartnerView)||stopPartnerPreview)return;
 const opt=automaticUpdates();if(!native.automaticUpdateChecks&&registeredAuto!==opt){native.setAutomaticUpdateChecks(opt);registeredAuto=opt}
 if(data?.settings.demo||!manual&&!opt)return;
 const start=native.checkForUpdates(manual);
 if(start==='started'){nowUpdate={state:'checking',version:native.availableVersion?.()||''};refreshUpdateUI()}
 else if(manual&&['offline','rate-limited'].includes(start))window.loomUpdateResult(start,native.availableVersion?.()||'');
}
function downloadUpdate(allowMetered=false){
 const native=window.LoomAndroid,version=native?.availableVersion?.()||'';
 if(!native?.downloadAvailableUpdate)return;
 const result=native.downloadAvailableUpdate(allowMetered);
 if(result==='metered'&&!allowMetered){
  const size=native.availableUpdateBytes?.()||0;
  const estimate=size?' This download is about '+Math.max(.1,size/1048576).toFixed(1)+' MB.':'';
  openSheet('ANDROID UPDATE','Use a metered connection?',node('p','Your data plan may charge for this download.'+estimate),
   add(node('div',null,'toolbar'),button('Not now',()=>sheet.close()),primary('Download update',()=>{sheet.close();downloadUpdate(true)})));
  return;
 }
 if(result!=='busy')window.loomUpdateResult(result==='started'?'downloading':result==='unavailable'?'error':result,version);
}
function installUpdate(){
 const native=window.LoomAndroid;if(!native?.installAvailableUpdate)return;
 const result=native.installAvailableUpdate();
 if(result!=='busy')window.loomUpdateResult(result==='started'?'installing':result==='unavailable'?'invalid':result,native.availableVersion?.()||'');
}
window.loomUpdateResult=(state,version)=>{
 if(!['available','current','no-release','error','rate-limited','downloading','ready','installing','offline','metered','download-error','invalid','permission','install-error'].includes(state))return;
 const v=String(version||window.LoomAndroid?.availableVersion?.()||'').slice(0,32);
 const changed=state!==nowUpdate.state||v!==nowUpdate.version;
 nowUpdate={state,version:v};refreshUpdateUI();
 if(changed&&!$('loom-update-state')&&!stopPartnerPreview&&(state==='available'||state==='ready')){
  const location=inPartnerView?'Tools → Settings → About Loom':'Tools → Settings → About Loom';
  toast('Loom update '+(state==='ready'?'ready':'available')+' in '+location);
 }
};
function createUpdateControls(){
 const native=window.LoomAndroid,about=node('div',null,'loom-update-controls');
 const {details,appendGroup}=settingsCards({node,add});
 if(native?.checkForUpdates&&native.updatesSupported?.()!==false){
  const cached=native.availableVersion?.(),stage=native.updateDownloadState?.();
  if(stage&&stage!=='idle'&&nowUpdate.state==='idle')nowUpdate={state:stage,version:cached||''};
  else if(cached&&nowUpdate.state==='idle')nowUpdate={state:'available',version:cached};
  const update=node('p',null,'muted');update.id='loom-update-state';update.setAttribute('role','status');
  const check=button('Check for updates',()=>checkUpdates(true));check.id='loom-update-check';
  const get=primary('Download in Loom',()=>downloadUpdate());get.id='loom-update-download';get.hidden=true;
  const install=primary('Install update',installUpdate);install.id='loom-update-install';install.hidden=true;
  const unmetered=button('Auto-download on unmetered networks',e=>{
   const enabled=!native.automaticUpdateDownloads?.();native.setAutomaticUpdateDownloads?.(enabled);
   e.currentTarget.setAttribute('aria-pressed',String(enabled));
   if(enabled){checkUpdates();toast('Auto-download needs automatic checks to be on')}
  });
  unmetered.setAttribute('aria-pressed',String(Boolean(native.automaticUpdateDownloads?.())));
  const previews=button('Include test releases',e=>{
   const enabled=!native.updatePreviews?.();
   if(!native.setUpdatePreviews?.(enabled)){toast('Wait for the current update check or download to finish.');return}
   e.currentTarget.setAttribute('aria-pressed',String(enabled));
   nowUpdate={state:'idle',version:''};refreshUpdateUI();checkUpdates(true);
  });
  previews.setAttribute('aria-pressed',String(Boolean(native.updatePreviews?.())));
  const autoControl=button('Check automatically',async()=>{
   await setAutomaticUpdates(!automaticUpdates());
   autoControl.setAttribute('aria-pressed',String(automaticUpdates()));
   checkUpdates();
  });
  autoControl.setAttribute('aria-pressed',String(automaticUpdates()));
  const alertControl=typeof native.updateAlertsEnabled==='function'?button('Update notifications',async e=>{
   const control=e.currentTarget;
   if(native.updateAlertsEnabled()){native.setUpdateAlerts(false);control.setAttribute('aria-pressed',String(native.updateAlertsEnabled()));return}
   const state=native.updateAlertPermission?.();
   if(state==='request'){
    const granted=event=>{if(event.detail!=='result')return;window.removeEventListener('loom:reminder-permission',granted);clearTimeout(timeout);if(control.isConnected&&native.updateAlertPermission?.()==='allowed')control.click();};
    const timeout=setTimeout(()=>window.removeEventListener('loom:reminder-permission',granted),60_000);
    window.addEventListener('loom:reminder-permission',granted);native.requestReminderPermission?.();return;
   }
   if(state==='settings'||state==='channel'){native.openUpdateAlertSettings?.();toast('Allow Loom notifications in Android Settings, then turn this on again.');return}
   if(!native.setUpdateAlerts(true)){toast('Update notifications could not be enabled.');return}
   control.setAttribute('aria-pressed','true');
   if(!automaticUpdates()){await setAutomaticUpdates(true);autoControl.setAttribute('aria-pressed','true');}
   checkUpdates();
  }):null;
  if(alertControl){alertControl.setAttribute('aria-pressed',String(native.updateAlertsEnabled()));alertControl.title='Alerts when an automatic check finds a newer version';}
  appendGroup(about,'Version and updates','Loom '+native.installedVersion()+' · Downloads are verified before installation.',
   check,update,alertControl,autoControl,native.downloadAvailableUpdate&&get,native.installAvailableUpdate&&install,
   details('More update options',native.setAutomaticUpdateDownloads&&unmetered,native.setUpdatePreviews&&previews,native.setUpdatePreviews&&node('p','Test releases may have bugs.','muted')));
  queueMicrotask(refreshUpdateUI);
 }
 if(!native?.checkForUpdates||native.updatesSupported?.()===false){
  const web=readWebBuild(),feedback=node('p',null,'settings-note');feedback.setAttribute('role','status');
  const refresh=button('Reload Loom',()=>location.reload());refresh.hidden=true;
  const check=button('Check for updates',async()=>{
   check.disabled=true;feedback.textContent='Checking for an update.';refresh.hidden=true;
   try{const result=await checkWebBuild();feedback.textContent=result.state==='available'?'A new Loom build is available.':result.state==='current'?'You’re up to date.':'Version checks are available in the published web app.';refresh.hidden=result.state!=='available';}
   catch{feedback.textContent='Couldn’t check for updates. Try again when you’re online.';}
   finally{check.disabled=false}
  });
  const notices=button('Show update notices',e=>{
   const enabled=!webUpdateAlerts();if(!setWebUpdateAlerts(enabled)){toast('Could not save your update preference.');return}
   e.currentTarget.setAttribute('aria-pressed',String(enabled));toast(enabled?'Update notices are on while Loom is open.':'Update notices are off.');
  });
  notices.setAttribute('aria-pressed',String(webUpdateAlerts()));
  appendGroup(about,'Version and updates',web?'Loom '+web.version+' · Web':'Loom · Development build',check,web&&notices,feedback,refresh);
 }
 return about;
}
function createScreenshotControls(){
 const native=window.LoomAndroid;
 if(typeof native?.screenshotsAllowed!=='function'||typeof native?.setScreenshotsAllowed!=='function')return null;
  const capture=button('Allow screenshots',()=>{
   if(native.screenshotsAllowed()){native.setScreenshotsAllowed(false);return;}
   openSheet('DEVICE PRIVACY','Allow screenshots?',node('p','Screenshots and screen recordings can contain journal entries or health information. Only turn this on if you are comfortable with that.'),
    primary('Allow screenshots',()=>{native.setScreenshotsAllowed(true);sheet.close();capture.focus();}));
  });
  capture.id='android-screenshots-setting';
  const status=node('p','','muted');status.setAttribute('role','status');
  const update=()=>{
   const allowed=native.screenshotsAllowed();
   capture.setAttribute('aria-pressed',String(allowed));
   status.textContent=allowed?'Screenshots are allowed on this device.':'Screenshots are blocked on app screens.';
  };
  update();addEventListener('loom:screenshot-privacy',function refreshCapture(){
   if(!capture.isConnected){removeEventListener('loom:screenshot-privacy',refreshCapture);return;}
   update();
  });
 return add(node('div',null,'settings-actions'),capture,status);
}
let onboardingShown=false,onboardingEditing=false,welcomeBack=()=>{};
let welcomeSession={editing:false,replay:false,startAtName:false};
function enterWelcomeTour(session){
 welcomeSession={editing:false,replay:false,startAtName:false,...session};
 page('Welcome',true);
}
function showWelcomeTour(){
 const session=welcomeSession;
 const firstName=M.normalizeMemory(data.settings.memory).name;
 const goBack=()=>{
  if(route!=='Welcome'||welcomeSession!==session)return;
  welcomeBack=()=>{};page('Settings');
  $(session.replay?'replay-app-walkthrough':'redo-setup-questionnaire')?.focus({preventScroll:true});
 };
 welcomeBack=launchWelcomeTour({main,node,add,button,primary,firstName,startAtName:session.startAtName,finishLabel:session.replay?'Done':'Continue to setup',
  onExit:session.replay||session.editing?goBack:undefined,
  onPartnerSetup:data.settings.demo?null:{
   join:advance=>createPartnerJoinForm({onVerified:session.replay?null:connect=>{session.connectPartner=connect;advance();toast('Code verified. Finish the tour to open Partner mode.');}}),
   joining:()=>Boolean(session.connectPartner),clear:()=>{session.connectPartner=null;},share:()=>mountWalkthroughPartnerShare(()=>data)},
  onReturningUser:!data.settings.demo&&!session.replay&&!session.editing&&cloudBackupSupported()?()=>openWelcomeBackup(session,undefined,{restoreOnly:true}):undefined,
  onBackupSetup:data.settings.demo?undefined:done=>openWelcomeBackup(session,done),
  onAiSetup:!data.settings.demo&&topicFollowupsSupported()?done=>openAiConnection(()=>{session.aiChosen=true;done('AI follow-ups are on.');}):undefined,
  onOptionalSkip:id=>{if(id==='ai')session.aiChosen=true; },
  onNotificationsSetup:!data.settings.demo&&onNative()&&typeof window.LoomAndroid?.permission==='function'?done=>openWelcomeNotifications(session,done):undefined,
  onBatterySetup:!data.settings.demo&&batterySettingsAvailable()?()=>{
   if(!openBatterySettings())toast('Open Android Settings, then Apps > Loom > Battery.');
  }:undefined,
  onFinish:async({firstName:entry})=>{
   if(route!=='Welcome'||welcomeSession!==session)return false;
   const normalized=M.normalizeMemory({name:entry}).name;
   if(entry.trim()&&!normalized)return false;
   if(normalized!==M.normalizeMemory(data.settings.memory).name&&
    !await save(x=>{x.settings.memory={...M.normalizeMemory(x.settings.memory),name:normalized}},null,{render:false}))return false;
   if(!session.replay)await dismissWelcomeTour();
   if(session.connectPartner){session.connectPartner();location.reload();return true;}
   if(route==='Welcome'&&welcomeSession===session){
    if(session.replay)goBack();
    else{welcomeBack=()=>{};personalize(session.editing);}
   }
   return true;
  }});
}
function openAiConnection(onConnected=()=>{},{geminiOnly=false}={}){
 const status=node('p','','muted');status.setAttribute('role','status');
 const content=node('div',null,'stack');
 let account, busy=false;
 const activate=(saved=false)=>{
  if(!saved&&!setFollowupsEnabled(true)){status.textContent='Loom could not save your choice.';return;}
  sheet.close();onConnected();toast('AI follow-ups are on.');
 };
 const google=button('Use an approved Google account',async()=>{
  if(busy)return;
  busy=true;google.disabled=true;
  try{
   if(!account){
    status.textContent='Opening secure Google sign-in.';
    account=await prepareGoogleAiAccount();
    if(!content.isConnected||!sheet.open)return;
    google.textContent='Continue with Google';
    status.textContent='Continue to check whether your Google account is on Loom’s private access list.';
    return;
   }
   await account.signIn();
   if(!content.isConnected||!sheet.open)return;
   if(await configureApprovedAi(account,()=>content.isConnected&&sheet.open))activate();
   else status.textContent='Loom could not verify shared AI access for this Google account. You can use your own key or skip.';
  }catch{status.textContent='Google sign-in did not complete. Try again, use your own key, or skip.';}
  finally{busy=false;google.disabled=false;}
 });

 const personal=node('details');personal.append(node('summary','Use my own API key'));
 const provider=node('select');
 for(const [value,name] of [['gemini','Google Gemini'],['openrouter','OpenRouter']])provider.append(Object.assign(node('option',name),{value}));
 const key=Object.assign(node('input'),{type:'password',autocomplete:'off',spellcheck:false,maxLength:160,required:true});
 const use=primary(geminiOnly?'Use Gemini for this session':'Use key for this session',()=>{});
 use.type='submit';use.onclick=null;
 const form=add(node('form',null,'stack'),!geminiOnly&&label('AI provider',provider),label(geminiOnly?'Gemini API key':'Personal API key',key),use);
 form.addEventListener('submit',event=>{
  event.preventDefault();const value=key.value;key.value='';
  if(!configurePersonalAi(geminiOnly?'gemini':provider.value,value,{enableFollowups:geminiOnly})){status.textContent=geminiOnly?'Loom could not use that Gemini key. Check the key and try again.':'That key does not match the selected provider.';return;}
  activate(geminiOnly);
 });
 if(geminiOnly){
  add(content,node('p','Loom works without AI. Gemini receives broad topics, not your name, email, chat text, journal, or health records.'),
   node('p','This switches follow-ups and generic greetings to Gemini for this session. Loom never saves the key. Google may charge your account.','muted'),form,status);
  openSheet('OPTIONAL AI','Gemini API key',content);
  return;
 }
 personal.append(node('p','Loom keeps the key in memory until you close the app. Gemini handles everyday follow-ups and generic greetings without switching to another provider. Health guides stay source-based. Your provider may charge your account.','muted'),form);
 add(content,node('p','Loom works without AI. If you turn it on, only a broad topic goes to the provider, not your name, email, chat text, journal, or health records. Loom remembers an approved Google AI connection on this device until you turn it off or sign out.'),google,personal,status);
 openSheet('OPTIONAL AI','Connect AI follow-ups',content);
}

function openWelcomeNotifications(session,done){
 let reported=false;
 if(route!=='Welcome'||welcomeSession!==session)return;
 const native=window.LoomAndroid,status=node('p','','muted');status.setAttribute('role','status');
 const allow=primary('Allow notifications',()=>{
  if(native.permission()==='request'&&typeof native.requestReminderPermission==='function'){native.requestReminderPermission();refresh();}
  else if(native.permission()!=='allowed')native.notificationSettings?.();
 });
 const refresh=()=>{
  const state=native.permission();
  status.textContent=state==='allowed'?'Notifications are allowed. No reminder has been scheduled.':
   state==='request'?'Android will ask whether Loom can send notifications.':'Notifications are off. You can change this in Android settings.';
  if(state==='allowed'&&!reported){reported=true;done('Notifications allowed.');}
  allow.hidden=state==='allowed';allow.textContent=state==='request'?'Allow notifications':'Open Android settings';
 };
 const cleanup=event=>{if(event?.type==='close'&&sheet.open&&status.isConnected)return;removeEventListener('loom:reminder-permission',refresh);sheet.removeEventListener('close',cleanup);sheet.removeEventListener('loom:switch-sheet',cleanup);};
 openSheet('OPTIONAL NOTIFICATIONS','Notifications',node('p','Allow notifications if you want to set discreet reminders later. You can keep going without them.','muted'),status,allow);
 refresh();addEventListener('loom:reminder-permission',refresh);sheet.addEventListener('close',cleanup);sheet.addEventListener('loom:switch-sheet',cleanup);
}
function openWelcomeBackup(session,done,{restoreOnly=false}={}){
 if(route!=='Welcome'||welcomeSession!==session)return;
 const active=()=>sheet.open&&route==='Welcome'&&welcomeSession===session;
 const alternate=()=>add(node('div',null,'stack'),
  primary('Continue setup without Google',()=>sheet.close()),
  button('Look for a partner connection backup',()=>openWelcomePartnerBackups(session)),
  button('Import a downloaded Loom backup (JSON)',()=>importBackup()));
 const panel=createCloudBackupSettings({walkthrough:true,restoreOnly,onSaved:()=>done?.('Encrypted backup saved.'),active,onNoBackup:restoreOnly?alternate:undefined,
  getJournal:read,
  restoreJournal:async(choice,ensureActive)=>{
   data=await restoreCloud(choice,ensureActive);
   selected=today();reconcileReminder();if(sheet.open)sheet.close();welcomeBack=()=>{};
   page('Today');checkUpdates();toast('Encrypted backup restored');
  }});
 if(restoreOnly){
  openSheet('RETURNING TO LOOM','Find your Loom backup',panel,button('Back to setup',()=>sheet.close()));
 }else openSheet('OPTIONAL BACKUP','Google backup',panel);
}
function openWelcomePartnerBackups(session, role){
 if(route!=='Welcome'||welcomeSession!==session)return;
 const choose=()=>openWelcomePartnerBackups(session);
 if(!role){
  return openSheet('RETURNING TO LOOM','Find a partner connection backup',
   node('p','Choose the same role you backed up on your other device. A partner connection backup does not contain either journal.','muted'),
   button('Pia · I shared my code',()=>openWelcomePartnerBackups(session,'publisher')),
   button('Ember · I received a code',()=>openWelcomePartnerBackups(session,'reader')),
   button('Back to journal backup',()=>openWelcomeBackup(session,undefined,{restoreOnly:true})));
 }
 const ready=button(role==='reader'?'Open partner view':'Back to setup',()=>role==='reader'?location.reload():sheet.close());
 ready.hidden=true;
 const panel=createPartnerBackupPanel(role,{walkthrough:true,restoreOnly:true,
  active:()=>sheet.open&&route==='Welcome'&&welcomeSession===session,
  onRestored:()=>{ready.hidden=false;}});
 openSheet('RETURNING TO LOOM',role==='reader'?'Restore an Ember connection':'Restore a Pia connection',
  panel,ready,button('Choose a different backup type',choose));
}
function personalize(editing=false){
 onboardingEditing=editing;page('Setup',true);
}
function exitOnboarding(){const editing=onboardingEditing;page(editing?'Settings':'Today');if(editing)$('redo-setup-questionnaire')?.focus({preventScroll:true})}
function showSetup(){
 const editing=onboardingEditing,exit=exitOnboarding;
 launchOnboarding({main,node,add,button,primary,sourceLink,profile:data.settings.profile,memory:data.settings.memory,editing,onExit:exit,showCloudQuestion:editing||!welcomeSession.aiChosen,casualReflectionSupported:topicFollowupsSupported()&&!data.settings.demo,casualReflectionConsent:topicFollowupsEnabled(),casualReflectionDisclosure:followupDisclosure,
  onComplete:async(profile,topics,note,options)=>{
   if(!await save(x=>{
    updateCycleProfile(x,profile);
    if(typeof profile.pillTracking==='boolean')x.settings.mode=profile.pillTracking?'pill':'cycle';
    if(topics.length||note){
     const memory=M.normalizeMemory(x.settings.memory);
     memory.topics=[...new Set([...memory.topics,...topics])];
     if(note)memory.notes=appendSetupMemoryNote(memory.notes,note);
     x.settings.memory=memory;
    }
   },topics.length||note?'Preferences and Loom memory saved':'Preferences saved',{render:false}))return false;
   if(typeof options?.casualReflectionConsent==='boolean')setFollowupsEnabled(options.casualReflectionConsent);
   if(route==='Setup')exit();return true;
  }});
}
function showSettings(){
 const demo=data.settings.demo,native=window.LoomAndroid,
 toggle=(name,key,msg)=>{const b=button(name,async()=>{const value=!data.settings[key];if(await save(x=>x.settings[key]=value,msg)){main.querySelector('[data-setting='+key+']')?.focus({preventScroll:true});if(key==='autoCheck')checkUpdates()}});b.dataset.setting=key;b.setAttribute('aria-pressed',String(Boolean(data.settings[key])));return b};
 const settings=mountLoomSettings({node,add,button,onBack:()=>page('Tools')});
 const {details,appendGroup,groups:{preferences:prefs,privacy:privateData,device,about}}=settings;
 const eraseJournal=()=>confirmSheet('Delete all Loom records?','This cannot be undone on this device. Export your data first if you want a copy.',async()=>{try{const petRelay=linkedStreakPets('owner',data?.settings);const petRelayCleanup=petRelay?.enabled()?petRelay.clear().then(()=>true).catch(()=>false):Promise.resolve(true);await stopAutomaticJournalBackups();data=await erase();clearHistory('owner');localStorage.removeItem(expiredKey);clearWater('owner');try{localStorage.removeItem('loom-night-presets-v1')}catch{};clearBackground('owner');localStorage.removeItem('loom-shared-book-v1:owner');const petRelayCleared=await petRelayCleanup,petsCleared=clearLocalPetCollection('owner')&&petRelayCleared;const homeCleared=clearLocalHome('owner');memoryRuntime?.sync.clearWidget();const memoriesCleared=await Promise.all([createPartnerMemoryStore().clear(),createConnectedMomentsStore().clear()]).then(()=>true).catch(()=>false);try{writeQuizDraft(localStorage,{role:'owner',scope:'device-main'},{});}catch{}const guideHistoryCleared=clearGuideReading(),gameHistoryCleared=[clearGameHistory(),clearPigmentGame(),clearDailyGames()].every(Boolean),privateDatesCleared=clearPrivateDates(localStorage);partnerDateDays=partnerDateCalendar([]);clearPetalRewards();const chatHistoryCleared=clearLoomConversationHistory();const draftsCleared=await clearGuidedJournalDrafts().then(()=>true).catch(()=>false);setCasualConsent(false);setFollowupsEnabled(false);setGuideDraftsEnabled(false);minimizedChat=null;if(onNative()){window.LoomAndroid.cancel();window.LoomAndroid.setDailyInsightReminder?.('');clearLogReminderSettings('owner');reconcileReminder();checkUpdates()}selected=today();page('Today');toast(guideHistoryCleared&&gameHistoryCleared&&chatHistoryCleared&&draftsCleared&&memoriesCleared&&privateDatesCleared&&petsCleared&&homeCleared?'Local data deleted':'Journal cleared. Some local drafts or history could not be cleared.')}catch(e){toast(e.message)}});
 main.append(settings.root);
 const {checkinStyle,completed}=M.normalizeProfile(data.settings.profile);
 const redo=primary(completed?'Redo questionnaire':'Complete questionnaire',()=>personalize(true));redo.id='redo-setup-questionnaire';
 const replay=!demo&&button('Replay app walkthrough',()=>enterWelcomeTour({replay:true}));
 if(replay)replay.id='replay-app-walkthrough';
 const styleText={brief:'Check-ins: Brief',reflective:'Check-ins: Reflective'}[checkinStyle];
 const battery=!demo&&batterySettingsControl({node,add,button});
 if(battery)appendGroup(device,batterySettingsTitle,null,battery);
 if(!demo&&!data.settings.discreet){
  appendGroup(device,'Water intake','Drink reminders and your daily log.',button('Water intake',()=>openWater({node,add,button,openSheet})));
  appendGroup(privateData,'Food log',null,button('Open food log',()=>openNutrition('Settings')));
 }
 if(!demo)appendGroup(prefs,'Appearance studio','Explore scroll-reactive scenery and save your own looks.',backgroundControls({node,add,button,onOpen:()=>page('Appearance')},'owner'));
 const dailyInsightReminder=!demo&&createDailyInsightReminder();
 if(dailyInsightReminder)appendGroup(device,'Daily reminder','A simple nudge to open Loom. No health or journal details appear in notifications.',dailyInsightReminder);
 const logReminders=!demo&&createLogReminderSettings('owner',reconcileOwnerLogReminders);
 if(logReminders)appendGroup(device,'Check-in reminders','Choose what to be reminded about. Notifications never show health or journal details. Cycle reminders are estimates. Android may deliver them later than the time you choose.',logReminders);
 settings.appearance({theme:data.settings.theme,toggle,onTheme:async value=>{if(await save(x=>x.settings.theme=value,'Appearance saved'))main.querySelector('[name=theme]')?.focus({preventScroll:true})}});
 appendGroup(prefs,'Personalization',styleText||null,redo,replay,
  details('Reset options',data.settings.profile&&button('Clear setup preferences',()=>confirmSheet('Clear setup preferences?','This restores the default layout. It does not delete any journal records.',()=>save(x=>updateCycleProfile(x,M.emptyProfile()),'Preferences cleared',{close:true})))));
 const settingsCompanion=mountReadingDock({mount:main,left:null,node,button,openAsk:anchor=>enterLoomChat('guide',{anchor,resume:true}),getAvatar:()=>resolveMascotAppearance(data,selected).src,askId:'settings-ask-loom'});
 settingsCompanion.classList.add('loom-settings-dock');
 appendGroup(prefs,'Tracking',null,button('Tracking: '+(data.settings.mode==='pill'?'Pills':'Cycle'),tracking),button('Personalize guide topics',goals));
 appendGroup(privateData,'Privacy','Discreet Home hides tracking details on Today and pauses reading history. It does not pause partner sharing.',toggle('Discreet Home','discreet','Home privacy setting saved'),!demo&&button('Partner sharing',()=>page('Partner')));
 const memory=M.normalizeMemory(data.settings.memory), hasMemory=Boolean(memory.name||memory.notes||memory.topics.length);
 appendGroup(privateData,'Loom memory','Only the topics you choose shape suggestions. Your notes stay private.',!demo&&button('View or edit Loom memory',editLoomMemory),
  details('Reset options',!demo&&hasMemory&&button('Clear Loom memory',()=>confirmSheet('Clear Loom memory?','This clears the name, note, and topics saved here. It does not delete your journal or setup answers.',()=>save(x=>x.settings.memory=M.emptyMemory(),'Loom memory cleared',{close:true})))));

 const capture=createScreenshotControls();if(capture)appendGroup(privateData,'Screenshots','Startup errors can always be captured.',capture);
 if(topicFollowupsSupported()&&!demo){
  const focus=()=>main.querySelector('#loom-ai-followup-setting')?.focus({preventScroll:true});
  const apply=value=>{if(!setFollowupsEnabled(value)){toast('This device could not save your preference.');return;}if(value)sheet.close();render();focus();};
  const toggle=button(topicFollowupsEnabled()?'Turn off AI follow-ups':'Turn on AI follow-ups',()=>{
   if(topicFollowupsEnabled())apply(false);
   else openAiConnection(()=>render());
  });
  toggle.id='loom-ai-followup-setting';toggle.setAttribute('aria-pressed',String(topicFollowupsEnabled()));
  const gemini=button(aiConnectionType()==='gemini'?'Replace Gemini API key':'Add Gemini API key',()=>openAiConnection(()=>{render();main.querySelector('#loom-gemini-key-setting')?.focus({preventScroll:true});},{geminiOnly:true}));
  gemini.id='loom-gemini-key-setting';
  appendGroup(device,'AI follow-ups','Optional follow-up questions for everyday topics.',toggle,gemini,
   aiConnectionType()==='shared'&&button(onNative()?'Sign out of Google (AI and backup)':'Sign out of Google AI',async()=>{
    if(await signOutSharedAi())toast('Signed out of Google.');
    else toast('AI is off, but Google sign-out did not complete.');
    render();focus();
   }),
   aiConnectionType()&&aiConnectionType()!=='shared'&&button('Change AI connection',()=>openAiConnection(()=>render())),
   aiConnectionType()==='gemini'&&node('p','Gemini only. If unavailable, Loom replies locally.','muted'),
   topicFollowupsEnabled()&&webFollowupStatus()&&node('p',webFollowupStatus(),'muted'));
 }
 if(guideDraftsSupported()&&!demo&&(aiConnectionType()==='shared'||guideDraftsEnabled())){
  const apply=value=>{
   if(!setGuideDraftsEnabled(value)){toast('This device could not save your preference.');return}
   if(value)sheet.close();
   render();main.querySelector('#loom-ai-guide-setting')?.focus({preventScroll:true});
  };
  const toggle=button(guideDraftsEnabled()?'Turn off AI guides':'Turn on AI guides',()=>{
   if(guideDraftsEnabled())apply(false);
   else openSheet('YOUR CHOICE','AI guides',node('p',guideDraftDisclosure),primary('Allow AI guides',()=>apply(true)));
  });
  toggle.id='loom-ai-guide-setting';toggle.setAttribute('aria-pressed',String(guideDraftsEnabled()));
  appendGroup(device,'AI guides',aiConnectionType()==='shared'?'Creates a guide from checked sources when there’s no local match. Private writing stays on this device.':'Paused. Connect an approved Google account to use AI guides.',toggle);
 }
 appendGroup(privateData,'Journal data','Export a copy before clearing data or switching devices.',!demo&&button('Export my data (JSON)',exportBackup),!demo&&button('Import backup (JSON)',()=>importBackup()),details('More data options',!demo&&button('Load a sample journal',sample),!demo&&button('Delete all local data',eraseJournal,'danger')));
 if(!demo){
  const backup=createCloudBackupSettings({
  getJournal:read,
  restoreJournal:async (choice,ensureActive)=>{data=await restoreCloud(choice,ensureActive);selected=today();reconcileReminder();page('Today');checkUpdates();toast('Encrypted backup restored')},
   saveLocalBackup:exportBackup
  });
  backup.classList.add('panel','settings-section','settings-backup');
  privateData.append(backup);
 }
 appendGroup(device,'Reminders',demo?'Sample mode does not change real reminders.':onNative()?null:'Background reminders are available in the Android app.',onNative()&&!demo&&button(data.settings.reminder?'Daily reminder: '+data.settings.reminder:'Set a reminder',reminder));
 if(!demo)about.append(createUpdateControls());
 appendGroup(about,'About the app','A private cycle and pill journal. Guides are educational, not medical advice.',button('Browse guides',()=>page('Guides')));
}
function editLoomMemory(){
 const current=M.normalizeMemory(data.settings.memory);
 formSheet('PRIVATE TO THIS DEVICE','Loom memory',(form,err)=>{
  const name=field('text','memory-name',current.name,{maxLength:28,autocomplete:'off'});
  const note=Object.assign(node('textarea'),{name:'memory-note',rows:4,maxLength:600,value:current.notes});
  const options=add(node('fieldset',null,'chips'),node('legend','Topics to bring forward'));
  for(const [k,t] of [['cycle','Cycle'],['mood','Mood'],['pills','Pill routines'],['desire','Sexual health'],['hormones','Hormones']]){
   const input=field('checkbox','memory-topic',k);input.checked=current.topics.includes(k);
   options.append(add(node('label',null,'choice'),input,node('span',t)));
  }
  add(form,node('p','Your memory stays on this device and is included in backups you export. Ask Pia never sends it to NVIDIA or Turso.','muted'),
   label('What should Loom call you? (optional)',name),label('Private note to remember (optional)',note),options);
  submit(form,'Save Loom memory',v=>save(x=>x.settings.memory=M.normalizeMemory({name:v.get('memory-name'),notes:v.get('memory-note'),topics:v.getAll('memory-topic')}),'Loom memory saved',{close:true}),err);
 });
}
function tracking(){openSheet('TRACKING MODE','How would you like to track?',node('p','Switching changes Today’s display. It does not erase your history.'),add(node('div',null,'toolbar'),primary('Cycle',()=>save(x=>x.settings.mode='cycle','Cycle tracking on',{close:true})),primary('Pills',()=>save(x=>x.settings.mode='pill','Pill tracking on',{close:true}))))}
function goals(){formSheet('OPTIONAL','What would you like to read about?',(f,err)=>{const c=node('div',null,'chips');for(const g of topics){const i=field('checkbox','topic',g);i.checked=data.goals.includes(g);c.append(add(node('label',null,'choice'),i,node('span',g)))}f.append(node('p','This only changes the order of your guide collections.','muted'),c);submit(f,'Save topics',v=>save(x=>x.goals=v.getAll('topic'),'Topics saved',{close:true}),err)})}
function exportData(body,name,mime){if(onNative()){if(window.LoomAndroid.saveExport(body,name,mime)!=='ok')toast('Couldn’t open save picker.');return}const u=URL.createObjectURL(new Blob([body],{type:mime})),a=node('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30_000)}
function exportBackup(){openSheet('LOCAL BACKUP','Export Loom journal',node('p','This JSON file is not encrypted and can include private notes, Loom memory, setup preferences, and health records. Save it somewhere you control.','muted'),primary('Save JSON backup',()=>exportData(JSON.stringify(data,null,2),'loom-journal.json','application/json')))}
let pendingAndroidImport=null,androidImportChunks=[];
window.loomImportStart=()=>{androidImportChunks=[]};
window.loomImportChunk=text=>{androidImportChunks.push(text)};
window.loomImportEnd=()=>{const text=androidImportChunks.join("");androidImportChunks=[];window.loomImportResult(text,null)};
window.loomImportResult=(text,error)=>{const run=pendingAndroidImport;pendingAndroidImport=null;if(run)run(text,error)};
function importBackup(recovery=false){
 formSheet('LOCAL BACKUP','Import Loom backup',(form,err)=>{
  const input=field('file','backup','',{accept:'.json,application/json'});
  const preview=add(node('div',null,'stack'));preview.setAttribute('aria-live','polite');
  form.append(node('p','Choose a JSON backup exported by Loom. The file never leaves this device.','muted'));
  let choice=null,reading=0;
  const show=(raw,error)=>{choice=null;preview.replaceChildren();err.textContent='';try{if(error)throw Error(error);if(raw==null)return;choice=parseBackup(raw);preview.append(node('p',backupSummary(choice)),node('p','Restoring replaces the journal and settings on this device. It does not merge entries.','muted'));if(!recovery&&data&&route==='Settings')preview.append(button('Save current journal first',()=>exportData(JSON.stringify(data,null,2),'loom-journal.json','application/json')))}catch(e){err.textContent=e.message}finally{replace.disabled=!choice}};
  if(onNative()&&window.LoomAndroid.pickBackup){form.append(button('Choose JSON file',()=>{pendingAndroidImport=(raw,error)=>{if(form.isConnected)show(raw,error)};window.LoomAndroid.pickBackup()}));}
  else{form.append(label('Loom backup file',input));input.addEventListener('change',async()=>{const token=++reading;show(null);const file=input.files[0];if(!file)return;try{if(file.size>maxBackupBytes)throw Error('Choose a Loom backup smaller than 16 MB.');const raw=await file.text();if(token===reading&&form.isConnected)show(raw)}catch(e){if(token===reading)show(null,e.message)}})}
  form.append(preview,err);const replace=primary('Replace local journal',async()=>{if(!choice)return;replace.disabled=true;try{await stopAutomaticJournalBackups();const restored=await restore(choice);data=restored;checkUpdates();if(onNative()){window.LoomAndroid.cancel();reconcileReminder();if(data.settings.reminder&&window.LoomAndroid.permission()==='allowed')window.LoomAndroid.schedule(data.settings.reminder)}selected=today();page('Today');toast('Backup restored')}catch(e){err.textContent=e.message;replace.disabled=false}});replace.disabled=true;form.append(replace);form.onsubmit=e=>e.preventDefault();
 });
}
function sample(){
 if(data.settings.demo){confirmSheet('Exit sample mode?','Your real journal stays untouched. Any changes made to sample records will be discarded.',async()=>{try{data=await exitSample();reconcileReminder();checkUpdates();selected=today();page('Today');toast('Back to your journal')}catch(e){toast(e.message)}});return}
 confirmSheet('Try with sample records?','Sample records are stored separately. Exit sample mode at any time to return to your journal.',async()=>{try{data=await startSample(x=>{const n=today();x.periods=[{id:'sample',start:M.shift(n,-3),end:n,kind:'period'}];x.settings.mode='cycle';x.entries[n]={mood:'Happy',energy:'Medium',flow:'Light',symptoms:['Cramps'],notes:'Sample entry'}});reconcileReminder();checkUpdates();selected=today();page('Today');toast('Sample records loaded')}catch(e){toast(e.message)}});
}
function article(id,reason,options={}){
 const localGuide=guide(id),g=localGuide||knowledgeGuide(id)||cachedGuide(id);
 if(!g||route==='GuideReader')return;
 const trigger=sheet.open?modalReturn:document.activeElement;
 reader={from:route,scrollY:window.scrollY,trigger,local:!!localGuide,guide:g,reason,resume:options.resume,token:++readerSequence};
 try{window.history.pushState({...window.history.state,loomReader:reader.token},'');}catch{}
 page('GuideReader',true);
}
function readerReturn(){
 const previous=reader;if(route!=='GuideReader'||!previous)return;
 reader=null;page(previous.from,true);
 const prior=previous.trigger;
 const target=prior&&Array.from(main.querySelectorAll('button')).find(el=>
  (prior.id&&el.id===prior.id)||(prior.dataset.guideId&&el.dataset.guideId===prior.dataset.guideId)||
  (prior.dataset.featuredGuide&&el.dataset.featuredGuide===prior.dataset.featuredGuide)||
  (prior.getAttribute('aria-label')&&el.getAttribute('aria-label')===prior.getAttribute('aria-label')));
 (target||main).focus({preventScroll:true});
 window.scrollTo(0,previous.scrollY);
}
function exitGuideReader(){
 if(!reader||reader.leaving)return;
 if(window.history.state?.loomReader===reader.token){reader.leaving=true;window.history.back();}
 else readerReturn();
}
window.addEventListener('popstate',()=>{if(route==='GuideReader'&&window.history.state?.loomReader!==reader?.token)readerReturn()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&route==='GuideReader'&&!sheet.open){e.preventDefault();exitGuideReader()}});
function showGuideReader(){
 if(!reader)return;
 const {guide:g,reason,resume,local}=reader, id=g.id;
 const canRecord=Boolean(local&&!data.settings.discreet&&!data.settings.demo);
 let saved=data.bookmarks.includes(id);
 const bookmark=button(saved?'Remove bookmark':'Bookmark guide',async()=>{
  if(bookmark.disabled)return;
  bookmark.disabled=true;
  try{
   if(await save(x=>{x.bookmarks=x.bookmarks.includes(id)?x.bookmarks.filter(y=>y!==id):[...x.bookmarks,id]},saved?'Bookmark removed':'Guide bookmarked',{render:false})){
    saved=data.bookmarks.includes(id);bookmark.textContent=saved?'Remove bookmark':'Bookmark guide';bookmark.setAttribute('aria-pressed',String(saved));
   }
  }finally{bookmark.disabled=false}
 },'quiet loom-guide-reader-bookmark');
 bookmark.setAttribute('aria-pressed',String(saved));
 const finish=canRecord?button('Mark as finished',()=>{}):null;
 const {heading,header,paragraphs}=renderGuideReader({main,node,add,button,sourceLink,guide:g,back:exitGuideReader,bookmark,finish,
  reason:!data.settings.discreet&&reason?'Why this appeared: '+reason:null,diagram:guideDiagram,depth:guideDepth});
 heading.focus({preventScroll:true});
 if(local&&(canRecord||resume))disposeReader=attachGuideReading({id,header,paragraphs,finish,resume,onFinish:ok=>toast(ok?'Guide marked as finished':'Reading progress could not be saved on this device')})||(()=>{});
}
let chatState=null, minimizedChat=null, chatSequence=0;
const isLoomChatPanel=()=>route==='Ask'&&loomDesktop.matches&&!chatState?.expanded;
const chatRoot=state=>{while(state?.previous)state=state.previous;return state};
const newConversationId=()=>globalThis.crypto?.randomUUID?.()||('loom-'+Date.now()+'-'+chatSequence);
const chatHistoryAllowed=()=>!data.settings.discreet&&!data.settings.demo;
function keepLoomChatDraft(state){
 const chat=main.querySelector('.loom-chat');
 if(!state||!chat)return;
 const field=chat.querySelector(state.kind==='reflection'?'input[name="reflection-intent"]':'input[name="loom-guide-search"]');
 state.draft=field?.value??'';
 state.chatScroll=chat.scrollTop;
}
function fillLoomChatDraft(chat,state){
 const field=chat.querySelector(state.kind==='reflection'?'input[name="reflection-intent"]':'input[name="loom-guide-search"]');
 if(field&&typeof state.draft==='string'&&state.draft)field.value=state.draft;
 if(state.chatScroll&&isLoomChatPanel())chat.scrollTop=state.chatScroll;
}
function enterLoomChat(kind='guide',{anchor=document.activeElement,focusSearch=false,resume=false}={}){
 const rect=anchor?.getBoundingClientRect(),from=route,desktop=loomDesktop.matches;
 if(from==='Ask')keepLoomChatDraft(chatState);
 const privacyMode=data.settings.demo?'sample':data.settings.discreet?'discreet':'normal';
 if(minimizedChat&&minimizedChat.privacyMode!==privacyMode)minimizedChat=null;
 const stored=desktop&&from!=='Ask'&&minimizedChat?.source===from&&(resume||minimizedChat.kind===kind)?minimizedChat:null;
 if(stored)minimizedChat=null;
 chatState={query:'',submitted:false,prompt:null, ...stored, kind:stored?.kind||kind,from,source:from==='Ask'?(chatState?.source||'Guides'):from==='Checkin'?(tabFor(checkinState?.from)||'Today'):from,
  previous:from==='Ask'?chatState:null,triggerId:anchor?.id,triggerLabel:anchor?.getAttribute('aria-label'),
  scrollY:window.scrollY,token:++chatSequence,conversationId:stored?.conversationId||newConversationId(),expanded:false,
  leaving:false,minimizing:false,historyOpen:false,historyRevealed:false,privacyMode};
 if(chatHistoryAllowed())recordLoomConversation({id:chatState.conversationId,kind:chatState.kind});
 try{window.history.pushState({...window.history.state,loomChat:chatState.token},'');}catch{}
 page('Ask',true);
 if(isLoomChatPanel())window.scrollTo(0,chatRoot(chatState).scrollY);
 const chat=main.querySelector('.loom-chat');
 animateLoomChat(chat,rect&&rect.width>0&&rect.height>0?rect:null);
 if(focusSearch)chat?.querySelector('input[name="loom-guide-search"]')?.focus({preventScroll:true});
 else chat?.querySelector('h1')?.focus({preventScroll:true});
}
function returnFromLoomChat(){
 const state=chatState;if(route!=='Ask'||!state)return;
 const target=state.minimizing?chatRoot(state):state;
 if(state.minimizing){minimizedChat={...state,previous:null,leaving:false,minimizing:false};chatState=null;}
 else chatState=state.previous;
 page(target.from,true);
 const trigger=(target.triggerId&&document.getElementById(target.triggerId))||
  (target.triggerLabel&&Array.from(main.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===target.triggerLabel));
 (trigger||main.querySelector('h1')||main).focus({preventScroll:true});
 window.scrollTo(0,target.scrollY);
}
function exitLoomChat(minimize=false){
 if(!chatState||chatState.leaving)return;
 if(minimize===true){keepLoomChatDraft(chatState);chatState.minimizing=true}
 if(window.history.state?.loomChat===chatState.token){
  chatState.leaving=true;
  if(chatState.minimizing){
   let steps=1,parent=chatState.previous;
   while(parent){steps+=1;parent=parent.previous}
   window.history.go(-steps);
  }else window.history.back();
 }else returnFromLoomChat();
}
function resetLoomChatView(focusId){
 if(route!=='Ask'||!chatState)return;
 main.querySelector('.loom-chat')?.remove();
 render();
 if(isLoomChatPanel())window.scrollTo(0,chatRoot(chatState).scrollY);
 const target=(focusId&&document.getElementById(focusId))||main.querySelector('.loom-chat h1');
 target?.focus({preventScroll:true});
}
function openLoomHistoryEntry(entry){
 if(!chatState||!entry||!['guide','reflection'].includes(entry.kind))return;
 // A past title opens a fresh conversation in that mode. There is no stored transcript to restore.
 const {from,source,previous,triggerId,triggerLabel,scrollY,token,expanded,historyOpen,historyRevealed,privacyMode}=chatState;
 chatState={kind:entry.kind,conversationId:entry.id,from,source,previous,triggerId,triggerLabel,scrollY,token,expanded,historyOpen,historyRevealed,privacyMode,
  query:'',submitted:false,prompt:null,draft:'',chatScroll:0};
 resetLoomChatView();
}
function newLoomConversation(){
 if(!chatState)return;
 const entry={id:newConversationId(),kind:chatState.kind};
 if(chatHistoryAllowed())recordLoomConversation(entry);
 openLoomHistoryEntry(entry);
}
window.addEventListener('popstate',()=>{if(route==='Ask'&&window.history.state?.loomChat!==chatState?.token)returnFromLoomChat()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&route==='Ask'&&!sheet.open){e.preventDefault();exitLoomChat(isLoomChatPanel())}});
loomDesktop.addEventListener('change',()=>{
 if(route==='Ask'&&chatState){keepLoomChatDraft(chatState);resetLoomChatView()}
});
function openReflection(event){enterLoomChat('reflection',{anchor:event?.currentTarget||document.activeElement})}
function showLoomChat(sec){
 const state=chatState;if(!state)return;
 const desktop=loomDesktop.matches,panel=isLoomChatPanel();
 const getAvatar=()=>resolveMascotAppearance(data,selected).src;
 const getPresence=()=>loomPresence(data,new Date(),{date:selected});
 const getData=()=>data;
 let host=main, controls=null, conversations=null;
 if(desktop){
  if(panel){
   const source=tabFor(state.source)==='Insights'?'Insights':state.source==='Today'?'Today':'Guides';
   ({Insights:()=>showInsightsDashboard(sec),Today:showToday,Guides:insights}[source])();
   const background=node('section',null,'loom-desktop-chat-background');background.dataset.source=source;background.inert=true;
   background.append(...main.childNodes);main.append(background,chatVeil(()=>exitLoomChat(true)));
  }
  host=node('div',null,panel?'loom-desktop-chat-window':'loom-desktop-chat-expanded');
  if(panel){host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-labelledby','loom-chat-title')}
  main.append(host);
  const size=chatIcon(panel?'Expand Loom chat':'Restore Loom window',panel?'expand':'restore',()=>{
   keepLoomChatDraft(state);state.expanded=panel;resetLoomChatView('loom-chat-size');
  });size.id='loom-chat-size';
  controls=add(node('div',null,'loom-desktop-chat-toolbar'),size);
  conversations=mountConversationHistory({node,add,button,state,getData,reopen:openLoomHistoryEntry,
   startNew:newLoomConversation,onClear:()=>{minimizedChat=null},expanded:!panel});
  if(panel){
   const toggle=chatIcon('Conversation history','history',()=>{
    state.historyOpen=!state.historyOpen;conversations.hidden=!state.historyOpen;
    toggle.setAttribute('aria-expanded',String(state.historyOpen));
   });
   toggle.setAttribute('aria-controls',conversations.id);toggle.setAttribute('aria-expanded',String(state.historyOpen));
   const close=chatIcon('Close','close',()=>exitLoomChat(true));close.id='loom-chat-close';
   controls.prepend(toggle);controls.append(close);
   host.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||sheet.open)return;
    const focusable=[...host.querySelectorAll('button,input,textarea,a[href],summary')].filter(el=>!el.disabled&&el.getClientRects().length);
    if(!focusable.length)return;
    if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1).focus()}
    else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0].focus()}
   });
  }
 }
 let mobileHistory=null;
 if(!desktop){
  mobileHistory=node('dialog',null,'loom-mobile-history');
  mobileHistory.id='loom-mobile-history';
  mobileHistory.setAttribute('aria-labelledby','loom-conversations-label');
  const toggle=chatIcon('Conversation history','history',()=>{
   mobileHistory.showModal();
   toggle.setAttribute('aria-expanded','true');
  });
  toggle.setAttribute('aria-controls',mobileHistory.id);
  toggle.setAttribute('aria-expanded','false');
  const close=button('Close history',()=>mobileHistory.close(),'quiet loom-history-close');
  close.autofocus=true;
  mobileHistory.addEventListener('close',()=>toggle.setAttribute('aria-expanded','false'));
  mobileHistory.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
  mobileHistory.addEventListener('click',e=>{
   if(e.target!==mobileHistory)return;
   const r=mobileHistory.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)mobileHistory.close();
  });
  const closeThen=action=>(...args)=>{mobileHistory.close();action(...args)};
  conversations=mountConversationHistory({node,add,button,state,getData,
   reopen:closeThen(openLoomHistoryEntry),startNew:closeThen(newLoomConversation),
   onClear:()=>{minimizedChat=null},expanded:true});
  add(mobileHistory,close,conversations);
  controls=toggle;
 }
 const {body,shell}=mountLoomChat({main:host,node,add,button,state,back:exitLoomChat,getAvatar,getPresence,controls,connectAi:openAiConnection,casualSupported:topicFollowupsSupported()&&!data.settings.demo&&!data.settings.discreet,
  openPartnerDateDraft:partnerDatesVisible(data.settings)?openPartnerDateDraft:null,openNutritionDraft:nutritionVisible(data.settings)?openNutritionDraft:null,
  openHealthGuides:()=>enterLoomChat('guide',{focusSearch:true}),
  writeJournal:()=>{keepLoomChatDraft(state);checkin(today(),'journal')}});
 if(mobileHistory)host.append(mobileHistory);
 else if(conversations)host.append(conversations);
 if(state.kind==='reflection'){fillLoomChatDraft(shell,state);return}
 const openArticle=(...args)=>{keepLoomChatDraft(state);article(...args)};
 const open=mountAskLoom({container:body,present:content=>body.append(content),node,add,button,sourceLink,article:openArticle,getAvatar,getPresence,getData,
  getToday:today,openPartnerDateDraft:partnerDatesVisible(data.settings)?openPartnerDateDraft:null,openNutritionDraft:nutritionVisible(data.settings)?openNutritionDraft:null,saveLocal:(fn,message)=>save(fn,message,{render:false,journalLog:true}),openGuided:(...args)=>{keepLoomChatDraft(state);checkin(...args)},openReflection,
  online:false,showLauncher:false,searchOnOpen:true,chatState:state,mode:state.source==='Insights'?'insight-reading':'default',
  renderReading:()=>readingPanel({node,add,button,getData,article:openArticle}),
  suggested:lead=>[...new Set([lead,...(data.settings.discreet?[]:suggestedGuideIds(M.memoryGuidePrefs(data))),'cycle-days','journal'])]
   .map(id=>guide(id)||knowledgeGuide(id)).filter(Boolean).slice(0,3)});
 open();
 fillLoomChatDraft(shell,state);
 loadReadings({remote:!onNative()}).then(()=>body.dispatchEvent(new Event('loom:readings')));
}
function insights(){
 const {shell:guidesView,search,input}=mountGuideLibrary({main,getData:()=>data,today,node,add,button,field,article,openSheet});
 const getAvatar=()=>resolveMascotAppearance(data,selected).src;
 mountReadingDock({mount:guidesView,observeRoot:main,left:search,searchInput:input,node,button,
  openAsk:anchor=>enterLoomChat('guide',{anchor,resume:true}),getAvatar,askId:'guides-ask-loom'});
 loadReadings({remote:!onNative()}).then(()=>guidesView.dispatchEvent(new Event('loom:readings')));
}
function showInsightsDashboard(sec){
 renderDashboard(sec);
 const inputs=node('details',null,'insights-log');
 const date=field('date','log-date',today(),{min:'1900-01-01',max:today(),required:true});
 const choices=node('div',null,'chips');
 const day=()=>date.value;
 for(const [text,topic] of [['Period','dates'],['Discharge','discharge'],['Sex','sex'],['Water','water'],['Mood','mood'],['Symptoms','symptoms'],['Energy','energy'],['Pill','pill'],['Ovulation','ovulation'],['Sex drive','desire'],['Private marker','calendar'],['Journal','journal-manual']]){
  if(data.settings.demo&&['water','calendar','sex','ovulation'].includes(topic)||topic==='water'&&data.settings.discreet)continue;
  if(topic==='desire'&&!M.profilePreferences(data).focus.includes('desire'))continue;
  choices.append(button(text,()=>{
   if(!date.reportValidity())return;
   if(topic==='dates')periodEditor(M.periodOn(data,day()),day());
   else if(topic==='water')openWater({node,button,add,openSheet},'owner',day());
   else checkin(day(),topic);
  },'chip'));
 }
 add(inputs,node('summary','Add a record for a date'),label('Log date',date),choices);
 main.querySelector('.title')?.after(inputs);
 const streak=petalsShortcut();
 const water=petalsAllowed(data.settings)&&waterCard({node,add,button,openSheet},'owner',true);
 const energy=ownerEnergyInsights(data.settings,data.entries[today()]?.energy,stop=>{disposeTools=stop});

 main.querySelector('.insight-workspace')?.after(...[energy,streak,water].filter(Boolean));
 mountInsightReader({main,node,add,button,getAvatar:()=>resolveMascotAppearance(data,selected).src,
  openChat:({anchor,focusSearch})=>enterLoomChat('guide',{anchor,focusSearch,resume:true})});
}
function journal(){
 const now=today(),formatDate={weekday:'long',month:'long',day:'numeric'};
 const header=title('YOUR PRIVATE RECORDS','Journal','');header.classList.add('journal-title');
 const todayStamp=Object.assign(node('time',M.pretty(now,formatDate)),{dateTime:now});
 const manual=primary(data.entries[now]?.notes?'Edit today’s note':'Write on my own',event=>{
  event.currentTarget.focus({preventScroll:true});checkin(now,'journal-manual');
 });manual.id='journal-manual';
 const frontActions=add(node('div',null,'toolbar'),manual);
 const front=add(node('section',null,'journal-front'),add(node('div',null,'journal-front-copy'),node('p','TODAY','eyebrow'),todayStamp,node('p',data.entries[now]?'You have a check-in for today.':['What helped you feel like yourself today?','What would you like to leave here?','What felt different today?','What made today easier?'][+now.slice(-2)%4],'muted'),frontActions),floralIcon('journal','journal-front-art'));
 const filters=node('div',null,'chips journal-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter journal');
 for(const t of ['All','Check-ins','Periods','Pills','Discharge']){
  const b=button(t,()=>{journalFilter=t;render();main.querySelector('.journal-filters [aria-pressed=true]')?.focus()},'chip');
  b.setAttribute('aria-pressed',String(journalFilter===t));filters.append(b);
 }
 const entries=new Map();
 const record=(day,content)=>{if(!entries.has(day))entries.set(day,[]);entries.get(day).push(content)};
 function pageEntry(kind,icon,titleText,...content){
  const category=add(node('p',null,'journal-category'),floralIcon(icon),node('span',kind));
  return add(node('article',null,'journal-entry journal-paper'),category,node('h3',titleText),...content);
 }
 if(['All','Check-ins'].includes(journalFilter))for(const [day,row] of Object.entries(data.entries)){
  const metrics=[row.energy&&row.energy+' energy',M.periodOn(data,day)?.kind==='period'&&row.flow&&row.flow+' flow',row.desire&&'Sex drive: '+row.desire,...(row.symptoms||[]),Array.isArray(row.symptoms)&&!row.symptoms.length&&'No symptoms'].filter(Boolean);
  const meta=metrics.length?add(node('ul',null,'journal-metrics'),...metrics.map(m=>node('li',m))):null;
  const note=row.notes&&add(node('details',null,'cal-note journal-note-fold'),node('summary','Show private note'),node('p',row.notes));
  const edit=button('Edit check-in',()=>checkin(day,'journal'));edit.id='journal-edit-'+day;
  record(day,pageEntry('CHECK-IN','journal',row.mood||(row.notes?'A private note':'Check-in'),meta,note,edit));
 }
 if(['All','Periods'].includes(journalFilter))for(const p of data.periods){
  const range=p.start===p.end?'Recorded for this day.':M.pretty(p.start)+' to '+M.pretty(p.end);
  record(p.start,pageEntry('CYCLE DATES','cycle',p.kind==='period'?'Period':'Recorded bleeding',node('p',range+(p.flow?' · '+p.flow+' flow':''),'muted'),button('Edit dates',()=>periodEditor(p))));
 }
 if(['All','Discharge'].includes(journalFilter))for(const row of data.discharges||[]){
  record(row.start,pageEntry('DISCHARGE','flow',row.colour+' · '+row.texture,node('p',M.pretty(row.start)+' to '+M.pretty(row.end),'muted'),button('Edit discharge',()=>checkin(row.start,'discharge'))));
 }
 if(['All','Pills'].includes(journalFilter))for(const [day,value] of Object.entries(data.pills)){
  record(day,pageEntry('PILL RECORD','pill','Pill · '+state(value),button('Correct entry with Loom',()=>checkin(day,'pill'))));
 }
 const list=node('div',null,'journal-feed');
 for(const day of Array.from(entries.keys()).sort((a,b)=>b.localeCompare(a))){
  const date=Object.assign(node('time',M.pretty(day,{...formatDate,year:'numeric'})),{dateTime:day});
  const dateHeading=add(node('h2',null,'journal-date-heading'),date,day===now&&node('span','Today','journal-current'));
  list.append(add(node('section',null,'journal-day'),dateHeading,...entries.get(day)));
 }
 if(!entries.size){
  const showAll=journalFilter==='All'||journalFilter==='Check-ins';
  const emptyArt=Object.assign(node('img',null,'loom-empty-mascot'),{src:resolveMascotAppearance(data,now).src,alt:'',width:88,height:88});
  list.append(add(node('section',null,'journal-empty'),emptyArt,node('h2',showAll?'A fresh page':'Nothing recorded here yet.'),node('p',showAll?'Tap Pia to start a private journal entry. A sentence is enough.':'Records will appear here once you save them.','muted')));
 }
 const dock=button('',event=>{event.currentTarget.focus({preventScroll:true});checkin(now,'journal-guided')},'loom-dock journal-dock');dock.id='journal-dock';dock.setAttribute('aria-label','Write with Pia');dock.setAttribute('aria-haspopup','dialog');
 add(dock,Object.assign(node('img'),{src:resolveMascotAppearance(data,selected).src,alt:'',width:64,height:64}),node('span','Write with Pia','journal-dock-label'));
 const books=node('div',null,'journal-books');
 if(petalsAllowed(data.settings))books.append(dailyBookCard('owner',openDailyBook),dailyBookCard('owner',openDailyBook,true));
 add(main,header,front,books,filters,entries.size&&journalBrowser({node,add,button,list,now,filters}),list,dock);
}
function render(){if(!data||stopPartnerPreview)return;reconcileHomeWidget('owner',!data.settings.demo&&!data.settings.discreet);if(route==='Today'&&main.querySelector('.loom-couples-quiz[open]'))return;if(route==='PartnerMemories'&&main.querySelector('.loom-memory'))return;syncPartnerSharing(data);applyTheme();applyPetalCosmetics(data.settings);if((route==='DailyBook'&&main.querySelector('.daily-book-page'))||(route==='Appearance'&&main.querySelector('.scenery-editor'))||(route==='HomePets'&&main.querySelector('.loom-home-pets'))||(route==='Welcome'&&main.querySelector('.loom-welcome-tour'))||(route==='Setup'&&main.querySelector('.loom-profile-setup'))||(route==='GuideReader'&&main.querySelector('.loom-guide-reader'))||(route==='Ask'&&main.querySelector('.loom-chat')?.dataset.session===String(chatState?.token))||(route==='Checkin'&&main.querySelector('.checkin-page')))return;disposeSticker();disposeMascot();disposeTools();disposeSticker=disposeMascot=disposeTools=()=>{};document.documentElement.dir=data.settings.rtl?'rtl':'ltr';document.documentElement.dataset.reduced=String(data.settings.reduced);tabs.hidden=['Welcome','Setup','GuideReader','Checkin','NightSounds','HomePets','Appearance','DailyBook'].includes(route)||(route==='Ask'&&!isLoomChatPanel());tabs.inert=isLoomChatPanel();if(!tabs.hidden)renderNav();stopPartnerSettings?.();stopPartnerSettings=null;main.replaceChildren();main.dataset.page=route;if(route==='Ask')main.dataset.loomChatLayout=isLoomChatPanel()?'panel':'page';else delete main.dataset.loomChatLayout;if(route!=='Checkin')delete main.dataset.checkinLayout;if(route==='Partner'){stopPartnerSettings=mountPartnerSettings(main,{goBack:()=>page('Settings'),getData:()=>data,onPreview:openPartnerPreview});if(!data.settings.demo&&(!onNative()||typeof globalThis.LoomBackupNative?.postMessage==='function')) main.querySelector('.loom-partner-view')?.append(createPartnerBackupSettings('publisher'),createPartnerBackupSettings('reader'));return;}if(route==='Welcome'){showWelcomeTour();return;}if(route==='Setup'){showSetup();return;}if(route==='GuideReader'){showGuideReader();return;}if(route==='NightSounds'){showNightSounds();return;}if(route==='HomePets'){showLoomHome();return;}if(route==='DailyBook'){showDailyBook();return;}if(route==='Appearance'){main.append(mountAppearanceStudio({node,add,button,onBack:()=>page('Settings')},'owner'));return;}if(route==='Ask'){const chatContext={data,main,selected,setDate:s=>selected=s,selectedToday:today,render,page,node,add,button,primary,section,title,checkin,periodEditor,article,history,openSheet,save,toast,sourceLink,exportData,goals};showLoomChat(chatContext);return;}if(route==='Checkin'){showCheckin();return;}if(data.settings.demo)main.append(add(node('aside',null,'sample-notice'),add(node('div'),node('strong','Sample mode'),node('p','Changes here do not affect your journal.','muted')),button('Exit sample mode',sample)));const sec={data,main,selected,setDate:s=>selected=s,selectedToday:today,render,page,node,add,button,primary,section,title,checkin,periodEditor,article,history,openSheet,save,toast,sourceLink,exportData,goals};
 ({Today:showToday,Pills:pills,Insights:()=>showInsightsDashboard(sec),Guides:insights,Journal:journal,Tools:showTools,PartnerDates:showPartnerDates,PartnerMemories:showPartnerMemories,Nutrition:showNutrition,Settings:()=>showSettings()}[route]||(()=>secondary(route,sec)))()}

if(!onNative()&&'serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='127.0.0.1'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
function recovery(){main.replaceChildren(title('LOCAL STORAGE','Couldn\'t open your journal.','Loom did not replace or delete your records.'),add(node('div',null,'stack'),primary('Try again',boot),button('Import a saved backup',()=>importBackup(true)),button('Save a recovery copy',async()=>{try{const raw=await recoverRaw();exportData(JSON.stringify(raw,null,2),'loom-recovery.json','application/json')}catch{toast('This device did not allow access to the stored copy.')}})),node('p','A recovery copy can contain unencrypted private records. Keep it somewhere you control.','muted'));}
window.addEventListener('loom:ai-connection',()=>{if(data&&route==='Settings'&&!sheet.open)render();});
function boot(){read().then(async x=>{data=x;petUpdates.wake();if(!x.settings.demo)void restoreApprovedAi(prepareGoogleAiAccount);const askLanding=!onNative()&&new URLSearchParams(location.search).get('ask')==='1';if(askLanding)route='Guides';if(!onboardingShown&&data.settings.profile===null&&!data.settings.demo&&!(await hasCompletedCloudRestore().catch(()=>false))){onboardingShown=true;const pending=await hasPendingWelcomeTour().catch(()=>false);welcomeSession={editing:false,replay:false,startAtName:!pending};route=pending?'Welcome':askLanding?'Guides':'Setup';}reconcileReminder();queuePartnerDateMarkers();render();memoryRuntime?.poll(true);if(showNightFromLaunch){showNightFromLaunch=false;if(route!=='Setup'&&route!=='Welcome')openNightSounds();}checkUpdates();loadReadings({remote:!onNative()})}).catch(recovery)}
window.loomBack=()=>{if(wishlistBack()||closeOpenCouplesQuiz())return true;if(sheet.open){const cancel=new Event('cancel',{cancelable:true});if(sheet.dispatchEvent(cancel))sheet.close();return true}if(route==='Welcome'){welcomeBack();return true}if(route==='Setup'){if(!main.querySelector('.loom-profile-setup[aria-busy=true]'))exitOnboarding();return true}if(route==='GuideReader'){exitGuideReader();return true}if(route==='Ask'){exitLoomChat();return true}if(route==='Checkin'){exitCheckin();return true}if(route==='NightSounds'){backFromNightSounds();return true}if(route==='DailyBook'){ownerBookRoute?.exit();return true}if(route==='HomePets'){if(!ownerNestBack())ownerNestRoute?.exit();return true}if(route==='PartnerMemories'){if(!memoryBack())page('Tools');return true}if(route==='PartnerDates'){if(!partnerDateBack())page('Tools');return true}if(route==='Nutrition'){page(nutritionReturn);return true}if(route==='Appearance'){page('Settings');return true}if(route!=='Today'){page(['Pills','Patterns','Calendar','History'].includes(route)?'Insights':route==='Partner'?'Settings':route==='Settings'?'Tools':['Messages','Support'].includes(route)?'Guides':'Today');return true}return false};
function openPartnerPreview(){
 if(stopPartnerPreview)return;
 stopPartnerSettings?.();stopPartnerSettings=null;
 delete tabs.dataset.frame;delete tabs.dataset.layout;
 const end=mountPartnerView({main,tabs,preview:true,onExit:()=>{
  stopPartnerPreview?.();stopPartnerPreview=null;page('Partner');
  main.querySelector('.partner-preview-toggle')?.focus();
 }});
 if(end){stopPartnerPreview=end;main.focus({preventScroll:true});window.scrollTo(0,0)}
}
window.loomOpenDailyInsight=()=>{
 if(!data)return false;
 // Do not interrupt first-run, editing, or a sample mode preview.
 if(route==='Welcome'||route==='Setup'||route==='Checkin'||route==='PartnerMemories'||data.settings.demo||stopPartnerPreview||sheet.open)return true;
 selected=today();page('Today');return true;
};
window.loomOpenLogReminder=mask=>{
 if(!data)return false;
 if(['Welcome','Setup','Checkin','PartnerMemories','Ask'].includes(route)||data.settings.demo||data.settings.discreet||stopPartnerPreview||sheet.open)return true;
 const day=today(),set=logReminderSettings('owner');
 const repeating=(set.mood&&!data.entries[day]?.mood?reminderBits.mood:0)|(set.games&&!getDailyGameInsights(day).today?reminderBits.games:0);
 const current=(Number(mask)||0)&(repeating|(set.cycle?ownerCycleReminders(data,day)[day]||0:0));
 if(!current)return true;
 selected=day;page('Today');
 openLogReminderSummary(current,{open:openSheet,node,add,button,
  mood:()=>{sheet.close();checkin(day,'mood')},period:()=>periodEditor(null,day),dismiss:()=>sheet.close(),games:()=>{sheet.close();openGames({daily:true})}});
 return true;
};
window.loomOpenPartnerMemories=(destination='camera')=>{
 if(!data)return false;
 if(['Welcome','Setup','Checkin'].includes(route)||data.settings.demo||stopPartnerPreview||sheet.open)return true;
 if(route==='PartnerMemories'){memoryWidgetOpen(destination);return true;}
 launchMemoryDestination=destination;page('PartnerMemories');return true;
};
const inPartnerView=isPartnerView()&&mountPartnerView({main,tabs,personalTools:partnerToolViews(),connectAi:openAiConnection,makeUpdateControls:createUpdateControls,makeScreenshotControls:createScreenshotControls,makeConnectionBackup:()=>onNative()&&typeof globalThis.LoomBackupNative?.postMessage!=='function'?null:createPartnerBackupSettings('reader')});
if(!inPartnerView){
 startWaterReminders('owner',()=>!data||data.settings.demo||data.settings.discreet,toast);
 ownerMemoryRuntime();boot();
 const resumeBackup=()=>{if(!document.hidden&&!stopPartnerPreview)automaticCloudBackup.queue(0)};
 window.addEventListener('pageshow',resumeBackup);
 window.addEventListener('online',resumeBackup);
 document.addEventListener('visibilitychange',resumeBackup);
 resumeBackup();
}else{void restoreApprovedAi(prepareGoogleAiAccount);checkUpdates();}
const petRole=inPartnerView?'partner':'owner';
startBackground(petRole);
if(inPartnerView)reconcileHomeWidget('partner',true);
window.loomHomeWidgetTrusted=()=>{
 if(inPartnerView||data)reconcileHomeWidget(petRole,inPartnerView||Boolean(!data.settings.demo&&!data.settings.discreet&&!stopPartnerPreview),{force:true});
 if(!inPartnerView)reconcileOwnerLogReminders();
};
window.loomHomeWidgetOpen=()=>{
 if(!inPartnerView&&(!data||['Welcome','Setup'].includes(route)||data.settings.demo||data.settings.discreet||stopPartnerPreview))return false;
 if(sheet.open)return false;
 if(inPartnerView)return window.loomOpenPartnerNest?.()??false;
 if(route!=='HomePets'){if(route!=='Tools')page('Tools');openLoomHome()}
 return true;
};
window.addEventListener('loom:pets-changed',({detail})=>{if(detail?.role===petRole&&!stopPartnerPreview)queueHomeWidgetRefresh(petRole)});

const getPetSync=()=>stopPartnerPreview||!inPartnerView&&!petalsAllowed(data?.settings)
 ?null:linkedStreakPets(petRole,inPartnerView?{}:data?.settings);
const petUpdates=startPartnerForegroundSync(async()=>{
 const remote=getPetSync();
 if(!remote?.enabled()||main.querySelector('.loom-streak-pets'))return;
 const days=await (inPartnerView?readPartnerPetals():readPetals());
 const result=await remote.sync(days);
 if(getPetSync()?.scope===remote.scope&&remote.enabled())saveSharedPetProgress(petRole,result);
},{canRun:()=>Boolean(getPetSync()?.enabled()),initialDelayMs:30000,minMs:45000,jitterMs:5000});
window.addEventListener('loom:pet-share-changed',()=>petUpdates.wake());

if(!onNative())watchWebUpdates(toast,{canWatch:()=>Boolean(inPartnerView||(data&&!data.settings.demo&&!stopPartnerPreview))});
// Only poll in a visible native Loom window. The bridge enforces the six-hour network interval.
if(onNative())setInterval(()=>{if(!document.hidden)checkUpdates()},15*60*1000);
window.addEventListener('pageshow',e=>{if(e.persisted&&!inPartnerView)read().then(x=>{data=x;reconcileReminder();render()}).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!stopPartnerPreview)checkUpdates();if(!document.hidden&&!inPartnerView&&!stopPartnerPreview){reconcileOwnerLogReminders();queuePartnerDateMarkers();if(!sheet.open)read().then(x=>{if(data&&(JSON.stringify(x)!==JSON.stringify(data)||JSON.stringify(x.calendarMarks)!==JSON.stringify(data.calendarMarks))){data=x;reconcileReminder();render();checkUpdates()}}).catch(()=>{})}});

if(!inPartnerView){
 window.addEventListener('loom:reminder-permission',reconcileOwnerLogReminders);
 partnerMarkerSync=startPartnerForegroundSync(syncPartnerDateMarkers,{canRun:()=>Boolean(data&&!stopPartnerPreview&&['Today','Insights'].includes(route)&&currentPartnerDateScope()&&currentPartnerDateScope()!==expiredPartnerDateScope)});
 const syncOpen=force=>{if(data&&!stopPartnerPreview&&!document.hidden)read().then(current=>syncPartnerSharing(current,force)).catch(()=>{})};
 window.addEventListener('online',()=>syncOpen(true));
 window.addEventListener('focus',()=>syncOpen(false));
 document.addEventListener('visibilitychange',()=>syncOpen(false));
 window.addEventListener('storage',event=>{if(event.key?.startsWith('loom-partner-'))syncOpen(false)});
 setInterval(()=>syncOpen(false),45_000);
}
