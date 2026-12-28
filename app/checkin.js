import {decorateTypewriter} from './loom-typewriter.js';
import {periodFlow,dischargeForm} from './loom-cycle-fields.js';
import {energyWords,listedMood,moodLabel} from './loom-moods.js';
import {createMoodPicker} from './loom-mood-picker.js';
import {checkinUnderstanding} from './loom-checkin-understanding.js';
import {logDateTopic,cleanLogDateQuestion} from './loom-log-followup.js';
import {acceptsNutritionDraft,nutritionDraftOffer,nutritionTrackerUnavailable,parseNutritionDraft} from './loom-nutrition-intent.js';
import {nutritionVisible} from './loom-nutrition-model.js';
import {floralIcon} from './floral-icons.js';
import {choiceMotion} from './motion.js';
import {automaticQuestionTopic,clinicalReflectionReply,localCheckinTurn,localReflectionTurn,reflectionIntent,urgentReflectionReply,usableAiQuestion} from './loom-chat.js';
import {followupDisclosure,followupsEnabled,followupsCoolingDown,topicFollowup,topicFollowupsEnabled,topicFollowupsSupported,webFollowup,webFollowupsSupported,webFollowupStatus} from './loom-casual-client.js';
import {createLoomLoader} from './loom-loader.js';
import {guidedJournalDraft} from './guided-journal-drafts.js';
import * as M from './model.js';
import {datePlanningRequest,datePlanChoices,planPrompts,planningSteps,resolvePlanDetail,plannedDate} from './loom-date-planning.js';
import {cycleDateKind,cycleMedicationForDates} from './ovulation-estimate.js';
import {mountMascot,resolveMascotAppearance} from './mascot.js';

const topics=[
 ['mood','Mood','♡','How are you feeling today?'],
 ['energy','Energy','ϟ','How much energy do you have today?'],
 ['symptoms','Symptoms','✧','Have you noticed any symptoms today?'],
 ['flow','Flow','◒','How would you describe your flow?'],
 ['pill','Pill','⊞','Did you take your pill?'],
 ['dates','Period dates','▦','When did the bleeding start?'],
 ['notes','A private note','✎','What would you like to remember?']
];
const desireTopic=['desire','Sex drive','personal','How is your sex drive today, compared with usual?'];
const choices={energy:['Low','Medium','High'],flow:M.flows,desire:['Lower than usual','About usual','Higher than usual']};

const typedTopics={mood:['mood','feelings'],energy:['energy','energy level'],symptoms:['symptoms','symptom'],flow:['flow','bleeding flow'],notes:['note','a note','private note','a private note','journal','journal entry'],pill:['pill','my pill','pill log'],dates:['period','period dates','bleeding dates','my period'],desire:['sex drive','desire']};
const replyExamples={
 mood:'Try “I feel happy,” or choose one of the moods.',
 energy:'Try “low energy,” or choose Low, Medium, or High.',
 symptoms:'Try “cramps and headache,” or choose all that apply.',
 flow:'Try “light flow,” or choose Light, Medium, or Heavy.',
 desire:'Choose an answer or type it exactly as shown.'
};
const normalizeReply=value=>value.normalize('NFKC').toLowerCase().replace(/[’‘]/gu,"'").trim().replace(/[.!?]+$/u,'').trim().replace(/\s+/gu,' ');
export function parseCheckinReply(input,key,allowDesire=false){
 const raw=String(input||'').trim(),text=normalizeReply(raw);
 if(!text)return null;
 if(/^(?:hi|hey|hello|just talk|talk|chat|i just want to talk|i want to talk|can we (?:just )?talk|take a moment|reflect)$/u.test(text))return {key:'talk'};
 if(key==='talk'&&/^(?:no|done|not now|go back|back|nothing)$/u.test(text))return {key:'home'};
 const note=/^(?:(?:save|add|write|log) )?(?:a )?(?:private )?note:\s*(.+)$/isu.exec(raw);
 if(note)return {key:'notes',draft:note[1].trim()};
 if(raw.normalize('NFKC').includes('?'))return null;
 const bare=text.replace(/^(?:i(?:'d| would) like to |i (?:want|need) to |can i |please )?/u,'').replace(/^(?:log|track|record|add|edit|write|save) (?:my |a )?/u,'');
 for(const [topic,aliases] of Object.entries(typedTopics))if((topic!=='desire'||allowDesire)&&aliases.includes(bare))return {key:topic};
 if(/^(?:i |i've |i have )?(?:took|taken|skipped|missed|didn't take|did not take) (?:my |the )?pill(?: today)?$/u.test(text)||key==='pill'&&/^(?:taken|skipped)$/u.test(text))return {key:'pill'};
 let match=/^(?:my )?(?:energy(?: level)? (?:is )?(low|medium|high)|(low|medium|high) energy)(?: today)?$/u.exec(text);
 if(match)return {key:'energy',values:[(match[1]||match[2]).replace(/^\w/u,c=>c.toUpperCase())]};
 match=/^(?:my )?(?:flow (?:is )?(light|medium|heavy)|(light|medium|heavy) flow)(?: today)?$/u.exec(text);
 if(match)return {key:'flow',values:[(match[1]||match[2]).replace(/^\w/u,c=>c.toUpperCase())]};
 const moodPhrase=text.replace(/^(?:today )?(?:i feel |i'm feeling |i am feeling |feeling |i'm |i am |my mood is )/u,'').replace(/ today$/u,'');
 const moodValue=listedMood(moodPhrase);
 if(energyWords.test(moodPhrase)&&(key==='mood'||moodPhrase!==text||moodPhrase==='low energy')){
  const level=/^(medium|high) energy$/u.exec(moodPhrase)?.[1];
  return {key:'energy',values:[level?level[0].toUpperCase()+level.slice(1):/^(?:energized|energetic)$/u.test(moodPhrase)?'High':'Low']};
 }
 if(moodValue&&(key!=='energy'||moodPhrase!==text))return {key:'mood',values:[moodValue]};
 if(key==='symptoms'&&/^(?:no|none|none of these|no symptoms|nothing|nothing today)$/u.test(text))return {key:'symptoms',values:[]};
 const symptomPhrase=text.replace(/^(?:i(?:'ve| have) got |i have |i feel |i'm having |i am having |feeling |symptoms:? )/u,'').replace(/^(?:log|track|record) /u,'').replace(/ today$/u,'');
 const parts=symptomPhrase.split(/\s*(?:,|\band\b)\s*/u).filter(Boolean);
 const matched=parts.map(part=>M.symptoms.find(item=>normalizeReply(item)===part.replace(/^(?:a|some) /u,'')));
 if(matched.length&&matched.every(Boolean))return {key:'symptoms',values:[...new Set(matched)]};
 if(key&&choices[key]&&(key!=='desire'||allowDesire)){
  const own=choices[key].find(item=>normalizeReply(item)===text);
  if(own)return {key,values:[own]};
 }
 return null;
}

// A small, local parser for firsthand check-ins, not an inference from a
// whole conversation. Do not guess categories, dates, or medical details.
export function suggestCheckinLog(input,{isToday=true}={}){
 const raw=String(input??'').trim();
 if(!raw||raw.length>150||/[?:"“”]/u.test(raw)||(!isToday&&/\b(?:today|now|this morning)\b/iu.test(raw)))return null;
 const text=normalizeReply(raw).replace(/[’]/gu,"'").replace(/^today,? /u,'')
  .replace(/,? (?:today|right now|this morning)$/u,'').trim();
 // Do not convert a discussion about feelings, an imagined situation, or
 // somebody else's experience into a proposed health record.
 if(/[.!?;]/u.test(text)||/\b(?:yesterday|ago|tomorrow|last|next|if|when|used to|not|never|would|might)\b/u.test(text))return null;
 const feel=/^(?:i feel|i(?:'m| am) (?:feeling|a bit)|im feeling|ive been feeling|i've been feeling|i am|i'm|im|my mood is) (.+)$/u.exec(text);
 if(feel){
  const value=feel[1].replace(/^(?:(?:really|pretty|quite|very|a bit|a little) )+/u,'');
  const exact=listedMood(value);
  if(exact)return {key:'mood',values:[exact]};
  if(/^(?:lo+w|down|sad|upset|anxious|stressed|worried|overwhelmed|angry|frustrated)$/u.test(value))return {key:'mood'};
  if(energyWords.test(value))return parseCheckinReply('I feel '+value,'home');
 }
 if(/^(?:my )?energy(?: level)? (?:is |feels )?(?:low|medium|high)$/u.test(text)||/^(?:i have|i(?:'m| am) feeling) (?:low|medium|high) energy$/u.test(text)){
  const value=/\b(low|medium|high)\b/u.exec(text)[1];
  return {key:'energy',values:[value[0].toUpperCase()+value.slice(1)]};
 }
 if(/^my flow (?:is|feels) (?:light|medium|heavy)$/u.test(text))return parseCheckinReply(text.replace(' feels ',' is '),'home');
 if(/^(?:i (?:have|have got|feel|got)|i(?:'m| am) (?:having|experiencing)|i've got|i've been having) /u.test(text)){
  const result=parseCheckinReply(text.replace(/^(?:i got|i(?:'m| am) experiencing|i've been having) /u,'i have '),'home');
  if(result?.key==='symptoms')return result;
 }
 const pill=/^(?:i (took|skipped|missed|didn't take)|i(?:'ve| have) (taken|skipped|missed)) my pill$/u.exec(text);
 if(pill)return {key:'pill',values:[/^(?:took|taken)$/u.test(pill[1]||pill[2])?'taken':'skipped']};
 if(isToday&&/^(?:my period (?:just )?started|i (?:just )?(?:got|started) my period)$/u.test(text))return {key:'dates'};
 return null;
}

const pillStatement=/^(?:so[ ,]+)?i (?:(?:just |think i )?took|(?:have |'ve )taken|may have taken) (?:my|the) (?:(?:last |active ){0,2})(?:pill|tablet)\b/u;
const pillCorrection=/\b(?:no[ ,]+wait|wait[ ,]+no|scratch that|i take that back|i (?:didn't|did not|never) (?:take|actually take|have)|(?:i )?(?:skipped|missed) (?:it|my|the|that)|not sure (?:if|whether)|actually (?:no|not)|maybe i (?:didn't|did not|never)|i (?:haven't|have not) (?:taken|had))\b/u;
function uncertainPillStatement(input){
 const raw=String(input??'').normalize('NFKC'),text=normalizeReply(raw).replace(/\u2019/gu,"'");
 return pillStatement.test(text)&&(raw.includes('?')||pillCorrection.test(text)||/\b(?:think i|may have)\b/u.test(text));
}
function pillBreakLog(input){
 const text=normalizeReply(String(input??'')).replace(/[’]/gu,"'");
 if(text.length>350||uncertainPillStatement(input)||!/^(?:so[ ,]+)?i (?:just )?took (?:my|the) last (?:active )?(?:pill|tablet)\s+(?:on\s+)?(?:thursday|monday|tuesday|wednesday|friday|saturday|sunday|yesterday|today|\d{4}-\d{2}-\d{2})\b/u.test(text))return null;
 if(!/\b(?:break|pill[- ]free|(?:next|new) (?:pill )?(?:pack|card)|waiting (?:for |the )?\d+[- ]day)\b/u.test(text))return null;
 // Never infer a dose date, that bleeding started, or the next pack schedule.
 return {key:'pill',values:['taken'],chooseDate:true};
}

export function launchCheckin(date,H,startTopic){
 const {main,sheet,node,button,primary,add,save,field,label,getData,confirmSheet,packEditor,connectAi,onExit,controls,openMeditation,openNutritionDraft,datePlanning,saveDateMarkers,openUnderstandingGuide,moodShareScope=()=>null,onSettled=()=>{}}=H;
 const manualJournal=startTopic==='journal-manual';
 const journalMode=manualJournal||startTopic==='journal'||startTopic==='journal-guided';
 const isOtherBleeding=()=>Boolean(cycleMedicationForDates(getData(),date)),appearance=resolveMascotAppearance(getData(),date,undefined,{preferCheckin:true});
 let initial=M.periodOn(getData(),date),dateKindChoice=null,journalDraft=null,journalEditing=false,guidedJournal=null,screenRevision=0;
 let talkCue=null,reflectionAbort=null,talkSafety=false,pendingLog=null,datePlan=null,planStep=null,editingPlan=false,planScope=null;
 const recentTalkReplies=[];
 let lastLookupTopic='';
 let disclosedMoodScope=null,current=getData().entries[date]||{},mood=appearance.mood,skin=appearance.skin,changed=false,dateStart=initial?.start||date,dateEnd=initial?.end||date,pillDate=date,pending=false,replyTopic='home';
 const scene=node('section',null,'loom-talk checkin-page'+(journalMode?' journal-talk':''));
 const stage=node('div',null,'talk-mascot loom-chat-mascot'),body=node('div',null,'talk-body');
 const canvas=Object.assign(node('canvas'),{width:360,height:360,hidden:true});
 const art=Object.assign(node('img'),{src:appearance.src,alt:''});
 stage.setAttribute('aria-hidden','true');add(stage,canvas,art);
 function updateMascot(preview){
  const next=resolveMascotAppearance(getData(),date,preview,{preferCheckin:true});
  mood=next.mood;skin=next.skin;
  if(art.getAttribute('src')!==next.src)art.src=next.src;
  stage.dispatchEvent(new Event('loom:mascot-update'));
 }
 const closeButton=add(button('',()=>close(),'quiet checkin-close'),floralIcon('next'),node('span','Close'));
 closeButton.setAttribute('aria-label','Close check-in');
 const heading=node('h1',manualJournal?'Write in Journal':journalMode?'Write with Pia':'With Pia');heading.id='loom-checkin-title';
 const meta=node('p',null,'talk-date');
 let aiPaused=false,localPending='';
 const pause=button('Pause AI',()=>{
  aiPaused=!aiPaused;
  if(aiPaused&&reflectionAbort){
   cancelReflection();
   if(localPending)showTalkReply(localPending,'local');
   localPending='';
  }
  syncAiLabel();
 },'quiet loom-pause-ai');
 const header=add(node('header',null,'checkin-header'),
  add(node('div',null,'checkin-header-inner'),closeButton,add(node('div',null,'checkin-header-copy'),heading,meta),pause,controls));
 const question=node('h2',null,'talk-bubble');question.id='talk-question';question.tabIndex=-1;question.setAttribute('aria-live','polite');
 const transcript=node('div',null,'checkin-transcript');transcript.setAttribute('aria-label','Messages in this session');
 const answers=node('div',null,'talk-answers');answers.setAttribute('aria-labelledby','talk-question');
 const error=node('p','','error');error.setAttribute('role','alert');
 const footer=node('div',null,'talk-footer');
 const replyInput=Object.assign(node('input',null,'checkin-reply-input'),{type:'text',placeholder:'Reply to Loom…',autocomplete:'off',maxLength:1800,spellcheck:false,enterKeyHint:'send'});
 replyInput.setAttribute('aria-label','Reply to Loom');replyInput.setAttribute('autocorrect','off');
 const replySend=Object.assign(node('button','Send','primary checkin-reply-send'),{type:'submit',disabled:true});
 const replyHelp=node('p','Only entries you choose to save are kept.','checkin-reply-help');
 replyHelp.id='loom-checkin-reply-help';replyInput.setAttribute('aria-describedby',replyHelp.id);
 const replyNotice=node('p','','checkin-reply-notice');replyNotice.setAttribute('role','status');
 const replyForm=add(node('form',null,'checkin-reply-form'),replyInput,replySend);
 const replyChips=node('div',null,'talk-topics talk-menu checkin-quick-replies loom-suggestion-rail');
 replyChips.setAttribute('role','group');replyChips.setAttribute('aria-label','Quick replies');
 const replyDock=add(node('section',null,'checkin-reply-dock'),replyNotice,replyChips,replyForm,replyHelp);
 replyDock.setAttribute('aria-label','Reply to Loom');
 replyInput.addEventListener('input',()=>{replySend.disabled=!replyInput.value.trim();replyNotice.textContent=''});
 replyForm.addEventListener('submit',event=>{
  event.preventDefault();if(pending)return;
  const line=replyInput.value.trim();if(!line)return;
  replyInput.value='';replySend.disabled=true;handleReply(line);
 });
 const from=node('p','Pia','eyebrow');
 const activeMessage=add(node('div',null,'checkin-message is-loom'),add(node('div',null,'checkin-bubble'),from,question));
 const active=add(node('section',null,'checkin-active'),
  activeMessage,
  add(node('div',null,'checkin-composer'),answers,error,footer));
 add(body,stage,transcript,active);add(scene,header,body,replyDock);scene.setAttribute('aria-labelledby',heading.id);
 const reduce=()=>getData().settings.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
 function close(){if(!pending)onExit()}
 function echo(text){
  if(!text)return;
  for(const [author,message,style] of [[from.textContent,question.textContent,'is-loom'],['You',text,'is-you']]){
   if(!message)continue;
   transcript.append(add(node('div',null,'checkin-message '+style),
    add(node('div',null,'checkin-bubble'),node('p',author,'eyebrow'),node('p',message))));
  }
  while(transcript.childElementCount>12)transcript.firstElementChild.remove();
 }
 const canLogDesire=()=>{const goals=getData().settings.profile?.goals;return Boolean(current.desire)||(Array.isArray(goals)&&goals.includes('desire'))};
 function journalComposer(prompt,edit=false) {
  if(edit)journalEditing=true;
  const sameDate=date===M.dateKey();
  const opening=prompt||(current.notes?"Anything you'd like to add to this page?":sameDate?'What would you like to remember about today?':'What would you like to remember about this day?');
  display(opening);
  const promptRow=node('div',null,'journal-prompts');promptRow.setAttribute('role','group');promptRow.setAttribute('aria-label','Optional writing prompts');
  for(const [labelText,questionText] of [
   ['A little moment','What small moment do you want to remember?'],
   ['What helped','Was there anything that made this day easier?']
  ]){
   const pick=button(labelText,()=>{
    const active=pick.getAttribute('aria-pressed')==='true';
    for(const item of promptRow.children)item.setAttribute('aria-pressed','false');
    if(!active)pick.setAttribute('aria-pressed','true');
    question.textContent=active?opening:questionText;
   },'quiet journal-prompt');
   pick.setAttribute('aria-pressed','false');promptRow.append(pick);
  }
  const form=node('form',null,'talk-form journal-composer');
  const hasHiddenNote=Boolean(current.notes&&!journalEditing&&journalDraft===null);
 const notes=Object.assign(node('textarea'),{name:'notes',id:'journal-note',autocomplete:'off',spellcheck:false,value:journalDraft??(hasHiddenNote?'':current.notes||''),rows:4,maxLength:1800,placeholder:'Start anywhere…'});
  const privacy=node('p','Private · Saved when you tap Save journal entry.','talk-hint');privacy.id='journal-note-help';
  notes.setAttribute('aria-describedby',privacy.id);notes.setAttribute('autocorrect','off');
  const saveNote=Object.assign(node('button','Save journal entry','primary'),{type:'submit'});
  form.onsubmit=e=>{
   e.preventDefault();const value=notes.value.trim();
   if(!value){error.textContent='Write a few words before saving.';notes.focus({preventScroll:true});return}
   journalDraft=value;commit(patchValue('notes',value),'Journal entry saved',saveNote,null,'A private journal note',Boolean(value));
  };
  add(form,label('Your private note',notes),privacy,saveNote);
  if(hasHiddenNote)answers.append(node('p','A private note is already saved for this day.','talk-hint'),button('Edit note',()=>journalComposer(undefined,true)));
  else {
   add(answers,form);
   decorateTypewriter(notes);
   scene.classList.add('writing-page');
   const more=add(node('details'),node('summary','Writing prompts'),promptRow);
   const cue=node('p','','talk-hint');cue.setAttribute('aria-live','polite');
   promptRow.addEventListener('click',()=>{cue.textContent=question.textContent===opening?'':question.textContent;more.open=false});
   form.prepend(cue);footer.append(more);
  }
  const moodButton=button(current.mood?'Edit mood':'Add a mood',()=>{if(!hasHiddenNote)journalDraft=notes.value;echo(current.mood?'Edit mood':'Add a mood');ask('mood')});
  footer.append(button('Write with Pia',e=>{
   if(!hasHiddenNote)journalDraft=notes.value;
   openGuidedJournal(e.currentTarget,()=>journalComposer(),()=>journalComposer(undefined,true))
  },'journal-guided-link'));
  const extras=add(node('details'),node('summary','More options'),moodButton);footer.append(extras);
  if(canLogDesire())extras.append(button(current.desire?'Edit sex drive':'Log sex drive',()=>{if(!hasHiddenNote)journalDraft=notes.value;echo('Sex drive');ask('desire')}));
  if(Object.keys(current).length)extras.append(button('Remove entry',()=>{
   if(pending)return;
   confirmSheet('Remove this journal entry?','This removes the note and check-in details for this day. A shared mood for today is removed too. Period dates and pill records stay.',
    async()=>{
     if(await save(x=>delete x.entries[date],'Journal entry removed',{render:false})){changed=true;sheet.close();close()}
    });
  },'talk-plain'));
 }
 async function openGuidedJournal(trigger,goBack,edit,cancelLabel){
  if(pending||trigger?.disabled)return;
  if(trigger)trigger.disabled=true;
  let revision=screenRevision;
  try{
   const {createGuidedJournal,appendGuidedJournalNote}=await import('./guided-journal.js');
   if(!scene.isConnected||revision!==screenRevision)return;
   display('Let’s write together.','notes');
   revision=screenRevision;
   scene.classList.remove('writing-page');scene.classList.add('is-guided-journal');
   const mount=node('div',null,'checkin-guided-journal');
   answers.append(mount);
   const onSave=async({note})=>{
    if(pending||!scene.isConnected)return false;
    pending=true;closeButton.disabled=true;scene.setAttribute('aria-busy','true');
    let noteFull=false;
    try{
     const saved=await save(x=>{
      const result=appendGuidedJournalNote(x.entries[date]?.notes||'',note);
      if(result===null){noteFull=true;throw Error('Your entry is full. Edit or shorten it before adding more.')}
      patchValue('notes',result)(x);
     },null,{render:false,journalLog:Boolean(note?.trim())});
     if(!saved)return noteFull?{saved:false,reason:'note-full'}:false;
     changed=true;current=getData().entries[date]||{};journalDraft=null;journalEditing=false;
     return true;
    }finally{
     pending=false;closeButton.disabled=false;scene.setAttribute('aria-busy','false');onSettled();
    }
   };
   guidedJournal=createGuidedJournal({existingNote:current.notes||'',onSave,onCancel:goBack,onEdit:edit,cancelLabel,
    draftStore:getData().settings.demo?null:guidedJournalDraft(date),
    ai:{
     available:()=>webReflection()&&followupsEnabled()&&!followupsCoolingDown()&&globalThis.navigator?.onLine!==false,
     topicFrom:({last,earlier})=>{
      // Journal assistance is explicitly per-session. A single fixed preset,
      // not even the inferred category, is the entire cloud input.
      const sensitive=/\b(?:journal|private|secret|password|address|phone|email|medical|medicat\w*|diagnos\w*|depress\w*|therap\w*|self[ -]?harm|suicid\w*|abuse\w*|trauma\w*|sex\w*|pregnan\w*|menstrua\w*|period\w*|pcos|pmdd|symptom\w*|sick\w*|unwell|panic|pill\w*|injur\w*)\b/iu;
      if(last.length>350||[...earlier,last].some(line=>sensitive.test(line.normalize('NFKC'))||['urgent','clinical','journal'].includes(reflectionIntent(line))))return null;
      const picked=reflectionIntent(last);
      return automaticQuestionTopic(picked,localReflectionTurn(last,{picked}),last)?'feelings':null;
     },
     question:async (preset,signal)=>{
      if(preset!=='feelings'||!webReflection()||!followupsEnabled())return null;
      const result=await webFollowup('feelings',signal);
      return usableAiQuestion(result)?result.reply:null;
     },
    }});
   guidedJournal.mount(mount);
   requestAnimationFrame(()=>{if(mount.isConnected)mount.scrollIntoView({block:'nearest'})});
  }catch{
   if(scene.isConnected&&revision===screenRevision){goBack();error.textContent='Write with Pia could not open. You can still write a private note.'}
  }finally{if(trigger?.isConnected)trigger.disabled=false}
 }
 function journalSaved(){
  journalDraft=null;journalEditing=false;
  display('Saved in your journal.');
  answers.append(node('p','This entry stays on this device.','talk-reply'));
  footer.append(primary('Done',close),button('Edit note',()=>journalComposer(undefined,true)));
  footer.append(button(current.mood?'Edit mood':'Add a mood',()=>ask('mood')));
 }
 function choose(prompt='What would you like to log right now?'){
  display(prompt,'home');
  answers.append(node('p','Choose a topic below, or tell me what’s on your mind.','checkin-choice-intro'));
  const tiles=replyChips;
  const logged={mood:Boolean(current.mood),energy:Boolean(current.energy),symptoms:Array.isArray(current.symptoms),flow:Boolean(current.flow),desire:Boolean(current.desire),notes:Boolean(current.notes),pill:Boolean(getData().pills[date]),dates:Boolean(M.periodOn(getData(),date))};
  for(const [id,title,glyph] of canLogDesire()?[...topics,desireTopic]:topics){
   if(id==='flow')continue;
   const t=title==='Period dates'&&isOtherBleeding()?'Bleeding dates':title;
   const b=button('',()=>{echo(t);ask(id)},'talk-tile '+id);b.setAttribute('aria-label',t);if(logged[id])b.setAttribute('aria-description','Saved for this date');
   const badge=logged[id]?node('span',null,'talk-saved'):null;badge?.setAttribute('aria-hidden','true');
   add(b,floralIcon(id==='desire'?glyph:id,'talk-glyph'),node('span',t),badge);tiles.append(b);
  }
  for(const [id,caption,icon] of [['discharge','Discharge','flow'],['sex','Sex','personal'],['ovulation','Ovulation estimate','cycle-peony'],['calendar','Private date markers','calendar']]){
   if(id!=='discharge'&&(getData().settings.demo||!saveDateMarkers))continue;
   const tile=button(caption,()=>ask(id),'talk-tile '+id);
   tile.prepend(floralIcon(icon,'talk-glyph'));tiles.append(tile);
  }
  if(openMeditation){const meditate=button('Meditate with Loom',openMeditation,'talk-tile meditation');meditate.prepend(floralIcon('today','talk-glyph'));tiles.append(meditate)}
  const expand=button('All topics',()=>{
   const open=replyChips.classList.toggle('is-expanded');
   expand.setAttribute('aria-expanded',String(open));
   expand.textContent=open?'Fewer topics':'All topics';
   if(!open)replyChips.scrollLeft=0;
  },'quiet checkin-more-topics');
  expand.setAttribute('aria-expanded','false');
  replyChips.id='loom-checkin-options';
  expand.setAttribute('aria-controls',replyChips.id);
  footer.append(expand,button(changed?'Done':'Not now',close,'quiet'));
  if(Object.keys(current).length)footer.append(button('Remove check-in…',()=>{
   if(pending)return;
   confirmSheet('Remove this check-in?','Period dates and pill records will stay.',async()=>{
    if(await save(x=>delete x.entries[date],'Check-in removed',{render:false})){changed=true;sheet.close();close()}
   });
  },'talk-plain'));
 }
 const allowedReflection=()=>!getData().settings.demo&&!getData().settings.discreet;
 const webReflection=()=>!aiPaused&&webFollowupsSupported()&&allowedReflection();
 const supportsTalkFollowups=()=>topicFollowupsSupported()&&allowedReflection();
 const talkFollowupsOn=()=>!aiPaused&&supportsTalkFollowups()&&topicFollowupsEnabled();
 function syncAiLabel(){
  pause.hidden=journalMode||!supportsTalkFollowups()||!topicFollowupsEnabled();
  pause.textContent=aiPaused?'Resume AI':'Pause AI';
  pause.setAttribute('aria-label',aiPaused?'Resume AI for this check-in':'Pause AI for this check-in');
  if(replyTopic==='talk'&&!pendingLog)replyHelp.textContent=describeTalk();
 }
 function describeTalk(){
  if(!allowedReflection())return 'On-device replies. AI questions are off in this mode.';
  if(aiPaused)return 'AI paused for this check-in. Replies stay on this device.';
  if(globalThis.navigator?.onLine===false)return 'Offline · Replies are on-device.';
  if(talkFollowupsOn()&&followupsCoolingDown())return 'AI unavailable · Replies are on-device.';
  if(talkFollowupsOn())
   return 'Replies are on-device. AI may add a question about a broad topic; your words aren’t sent.';
  return supportsTalkFollowups()?'On-device replies. AI questions are off.':'On-device replies. AI questions aren’t connected in this app.';
 }
 function cancelReflection(){reflectionAbort?.abort();reflectionAbort=null;}
 function casual(line,opening=false){
  const typed=String(line||'');
  const picked=opening?null:reflectionIntent(typed);
  const turn=opening?null:localCheckinTurn(typed,{picked,previousCue:talkCue,recent:recentTalkReplies});
  const action=turn?.action;
  if(action==='urgent')talkSafety=true;
  if(action==='journal'){echo(typed);ask('notes',0,null);return;}
  const prompt=opening?'We don’t have to log anything. What’s on your mind?':
   action==='urgent'?urgentReflectionReply:
   action==='clinical'?clinicalReflectionReply:
   action==='enough'?'We can leave it there for now. You can come back whenever you want.':
   action==='prompt'?picked==='practical'?'What small step could make the next hour a little easier?':
    picked==='gentle'?'Is there a part of this you’d rather take slowly?':'What would you like me to understand better?':
   turn.reply;
  if(turn?.cue)talkCue=turn.cue;
  const topic=!opening&&!talkSafety&&typed.length<=350&&globalThis.navigator?.onLine!==false&&talkFollowupsOn()&&!followupsCoolingDown()
   ? automaticQuestionTopic(picked,turn,typed) : null;
  if(typed)echo(typed);
  display(topic?'':prompt,'talk');
  if(!topic)rememberTalkReply(prompt);
  const controls=replyChips;
  if(action!=='urgent'){
   controls.append(button('Write a private note',()=>{echo('Write a private note');ask('notes',0,null)},'talk-tile'));
   if(connectAi&&supportsTalkFollowups()&&!topicFollowupsEnabled()&&action!=='clinical'){
    const choices=add(node('details',null,'checkin-followup-choice'),node('summary','AI follow-ups'),node('p',followupDisclosure,'muted'));
    choices.append(button('Turn on AI follow-ups',()=>connectAi(()=>{if(topicFollowupsEnabled()){choices.remove();syncAiLabel();replyInput.focus({preventScroll:true});}}),'quiet'));
    answers.append(choices);
   }
  }
  controls.append(button('Back to check-in',backToLogging,'quiet talk-tile'));
  if(topic)void answerTalkWithAI(topic,prompt);
 }
 function rememberTalkReply(text){
  recentTalkReplies.push(text);
  if(recentTalkReplies.length>12)recentTalkReplies.shift();
 }
 function showTalkReply(text,source){
  question.textContent=text;
  question.dataset.replySource=source;
  from.textContent=source==='ai'?'Pia · AI follow-up':'Pia · On device';
  activeMessage.style.display='';
  rememberTalkReply(text);
  question.scrollIntoView({block:'nearest'});
 }
 async function answerTalkWithAI(topic,localReply){
  const request=new AbortController(),revision=screenRevision;
  reflectionAbort=request;localPending=localReply;
  const loader=createLoomLoader('Loom is thinking…',{compact:true});
  answers.prepend(loader);
  let result;
  try{result=await topicFollowup(topic,request.signal);}catch{}
  finally{if(reflectionAbort===request){reflectionAbort=null;localPending=''}loader.remove();}
  if(!scene.isConnected||request.signal.aborted||screenRevision!==revision)return;
  if(talkFollowupsOn()&&usableAiQuestion(result,recentTalkReplies)){
   showTalkReply(result.reply,'ai');
  }else{
   showTalkReply(localReply,'local');
   if(talkFollowupsOn())replyHelp.textContent='AI is unavailable right now. This reply was made on this device.';
  }
 }
 function backToLogging(){lastLookupTopic='';talkCue=null;talkSafety=false;recentTalkReplies.length=0;choose();}
 function isExplicitLog(line){
  const text=normalizeReply(line);
  return /^(?:(?:i(?:'d| would) like to |i (?:want|need) to |can i |please )?)(?:log|track|record|add|edit|write|save)\s/u.test(text)||
    /^(?:(?:a )?(?:private )?note\s*:)/u.test(text)||
    Object.values(typedTopics).some(aliases=>aliases.includes(text));
 }
 function offerLog(line,proposal){
  echo(line);
  const names={mood:'your mood',energy:'your energy',symptoms:proposal.values?.length===1?'that symptom':'those symptoms',flow:'your flow',pill:'your pill',dates:isOtherBleeding()?'your bleeding dates':'your period start'};
  const subject=names[proposal.key];
  display(proposal.chooseDate?'You took the last pill in your pack. Want to log the day you took it? I won’t log bleeding or change your schedule.':'Would you like to log '+subject+'?','talk');
  pendingLog=proposal;
  replyHelp.textContent='Nothing is saved until you confirm.';
  const review=()=>{if(pendingLog===proposal)reviewLog(proposal,'Yes, review')};
  const decline=()=>{if(pendingLog===proposal)casual('Keep talking',true)};
  replyChips.append(button('Review log',review,'primary talk-tile'),button('Keep talking',decline,'quiet talk-tile'));
  if(proposal.chooseDate&&talkFollowupsOn()&&!followupsCoolingDown()&&globalThis.navigator?.onLine!==false)void phraseLogOffer(proposal);
 }
 async function phraseLogOffer(proposal){
  const request=new AbortController(),revision=screenRevision;
  reflectionAbort=request;
  const loader=createLoomLoader('Pia is phrasing a follow-up.',{compact:true});answers.prepend(loader);
  let result;try{result=await topicFollowup(logDateTopic,request.signal);}catch{}
  finally{if(reflectionAbort===request)reflectionAbort=null;loader.remove();}
  if(!scene.isConnected||request.signal.aborted||screenRevision!==revision||pendingLog!==proposal||!talkFollowupsOn())return;
  const followup=cleanLogDateQuestion(result?.reply);
  if(!followup)return;
  showTalkReply('You took the last pill in your pack. '+followup+' I won’t log bleeding or change your schedule.','ai');
  replyHelp.textContent='AI phrased the question. Your health details stayed on this device. Nothing is saved until you confirm.';
 }
 function reviewLog(proposal,reply){
  echo(reply);
  if(proposal.key==='food'){pendingLog=null;openNutritionDraft({...proposal.draft,day:date});return;}
  if(proposal.key==='dates'&&!initial)dateStart=dateEnd=date;
  if(proposal.chooseDate){ask('pill',1,proposal.values);return;}
  if(proposal.key==='pill')pillDate=date;
  ask(proposal.key,0,proposal.values);
 }
 function startDatePlan(draft){
  planScope=datePlanning.scope();datePlan={title:'',place:'',day:'',time:'',...draft};
  if(datePlan.day<M.dateKey())datePlan.day='';
  editingPlan=false;
  planStep=!datePlan.title?'title':!datePlan.place?'place':!datePlan.day?'day':'time';
  showDatePlan();
 }
 function cancelDatePlan(){
  datePlan=null;planStep=null;editingPlan=false;choose('No date was saved. What else is on your mind?');
 }
 function datePlanAnswer(value){
  if(pending||!datePlan)return;
  if(/^(?:cancel|never mind|nevermind|stop)(?:[.!?])?$/iu.test(value)){cancelDatePlan();return}
  if(!planStep){replyNotice.textContent='Use Save date or choose a detail to change. Nothing has been saved yet.';return;}
  let detail;
  try{
   detail=['place','time'].includes(planStep)&&/^(?:decide later|skip|not sure yet)[.!?]?$/iu.test(value)?'':resolvePlanDetail(planStep,value,M.dateKey());
  }catch(validation){replyNotice.textContent=validation.message;replyInput.focus({preventScroll:true});return;}
  echo(value);datePlan[planStep]=detail;
  const next=planningSteps.indexOf(planStep)+1;
  planStep=editingPlan?null:planningSteps[next]||null;
  if(planStep==='day'&&datePlan.day)planStep='time';
  editingPlan=false;showDatePlan();
 }
 function showDatePlan(){
  const step=planStep;
  display(step?planPrompts[step]:'Does this look right?','date-plan');
  replyHelp.textContent=planScope?'This plan only shares with your linked partner if you save it.':'This plan stays on this device if you save it.';
  const chip=(value,action=()=>datePlanAnswer(value))=>button(value,action,'talk-tile');
  const cancel=button('Cancel plan',cancelDatePlan);
  if(step){
   replyChips.append(...datePlanChoices(step,datePlan.title).map(x=>chip(x)));
   if(step==='day'||step==='time'){
    const picker=Object.assign(node('input'),{type:step==='day'?'date':'time',value:datePlan[step]||''});
    if(step==='day')picker.min=M.dateKey();
    const form=add(node('form',null,'talk-form loom-date-plan-picker'),label(step==='day'?'Pick a date':'Pick a time',picker),
     Object.assign(node('button',step==='day'?'Use this date':'Use this time','quiet'),{type:'submit'}));
    picker.required=true;
    form.onsubmit=event=>{event.preventDefault();if(picker.value)datePlanAnswer(picker.value)};
    answers.append(form);
   }
   footer.append(cancel);return;
  }
  const values={title:datePlan.title,place:datePlan.place||'Decide later',day:M.pretty(datePlan.day,{weekday:'long',month:'short',day:'numeric'}),time:datePlan.time||'Decide later'};
  const labels={title:'Date idea',place:'Place',day:'Date',time:'Time'};
  const review=node('div',null,'loom-date-plan-review');
  for(const key of planningSteps){
   const editDetail=button('Edit '+labels[key].toLowerCase(),()=>{planStep=key;editingPlan=true;showDatePlan()});
   review.append(add(node('div',null,'loom-date-plan-detail'),add(node('span'),node('small',labels[key],'eyebrow'),node('strong',values[key])),editDetail));
  }
  answers.append(review);
  const savePlan=primary(planScope?'Save shared plan':'Save date',async()=>{
   if(pending)return;
   pending=true;closeButton.disabled=savePlan.disabled=cancel.disabled=true;scene.setAttribute('aria-busy','true');
   try{
    await datePlanning.save(plannedDate(datePlan),planScope);
    if(!scene.isConnected)return;
    datePlan=null;planStep=null;display('Date saved. You can find it in Tools, under Partner dates.','date-plan-saved');
    replyDock.hidden=true;scene.classList.remove('has-reply');footer.append(primary('Done',close));
   }catch(problem){error.textContent=problem.message||'Could not save this date.'}
   finally{pending=false;closeButton.disabled=savePlan.disabled=cancel.disabled=false;scene.setAttribute('aria-busy','false');onSettled()}
  });
  footer.append(cancel,savePlan);
 }
 function showUnderstanding(result){
  if(result.kind==='records'){
   const {answer}=result;
   echo('Look up my saved records');display(answer.message,'talk');
   lastLookupTopic=result.context;
   for(const row of answer.items||[]){
    answers.append(add(node('div',null,'talk-reply'),node('strong',row.label),node('p',row.text),
     node('small',[row.date,row.source].filter(Boolean).join(' · '),'muted')));
   }
  }else if(result.kind==='guides'){
   echo('Find a guide');display('These Loom guides are a good place to start.','talk');
   for(const guide of result.guides)answers.append(button(guide.title,()=>openUnderstandingGuide?.(guide.id),'talk-tile'));
  }else{
   echo('Ask Pia');display(result.message,'talk');
  }
  replyChips.append(button('Back to check-in',backToLogging,'quiet talk-tile'));
 }
 async function handleReply(line){
  const intent=reflectionIntent(line);
  if(intent==='urgent'||intent==='clinical'){casual(line);return;}
  if(replyTopic==='date-plan'){datePlanAnswer(line);return;}
  const request=datePlanning&&!journalMode?datePlanningRequest(line,M.dateKey()):null;
  if(request){echo(line);startDatePlan(request);return;}
  if(pendingLog){
   const answer=normalizeReply(line).replace(/,\s*/gu,' ');
   if((pendingLog.key==='food'&&acceptsNutritionDraft(line))||/^(?:yes(?: please| log it| review)?|yeah(?: please)?|sure|review(?: log)?|log it)$/u.test(answer)){reviewLog(pendingLog,line);return;}
   if(/^(?:no(?: thanks| thank you)?|not now|keep talking|just talk)$/u.test(answer)){casual(line,true);return;}
   pendingLog=null; // A different message makes the old offer stale.
  }
  if((replyTopic==='home'||replyTopic==='talk'||replyTopic==='pill')&&!talkSafety&&uncertainPillStatement(line)){
   showUnderstanding({kind:'notice',message:"Would you like me to check what's already in your pill log, or were you telling me about the pill break? Nothing was saved."});
   return;
  }
  if(!journalMode&&!talkSafety&&(replyTopic==='home'||replyTopic==='talk')){
   const result=checkinUnderstanding(line,{data:getData(),now:M.dateKey(),lastTopic:lastLookupTopic});
   lastLookupTopic='';
   if(result){showUnderstanding(result);return;}
  }
  const food=(replyTopic==='home'||replyTopic==='talk')&&!talkSafety?parseNutritionDraft(line):null;
  if(food){
   const available=openNutritionDraft&&nutritionVisible(getData().settings);
   echo('Food log request');display(available?nutritionDraftOffer:nutritionTrackerUnavailable,'talk');
   if(available){
    const proposal={key:'food',draft:food};pendingLog=proposal;
    replyChips.append(button('Review food log',()=>{if(pendingLog===proposal)reviewLog(proposal,'Review food log')},'primary talk-tile'));
   }
   replyChips.append(button('Keep talking',()=>casual('Keep talking',true),'quiet talk-tile'));return;
  }
  const explicit=isExplicitLog(line);
  const proposal=(replyTopic==='home'||replyTopic==='talk')&&!talkSafety&&!explicit?(pillBreakLog(line)||suggestCheckinLog(line,{isToday:date===M.dateKey()})):null;
  if(proposal?.key==='flow'){ask('flow',0,proposal.values);return}
  if(proposal){offerLog(line,proposal);return;}
  const next=parseCheckinReply(line,replyTopic,canLogDesire());
  if(next?.key==='talk'&&!/^(?:hi|hey|hello)$/u.test(normalizeReply(line))){casual(line,true);return;}
  if(replyTopic==='talk'&&next?.key==='home'){echo(line);backToLogging();return;}
  // In talk mode, a feeling in ordinary speech is not consent to log it.
  // Explicit commands can still put a reviewable log form in this same chat.
  if(replyTopic==='talk'&&(!next||next.key==='talk'||!explicit)){casual(line);return;}
  if(!next){
   if(replyTopic==='home'){casual(line);return;}
   replyNotice.textContent=replyExamples[replyTopic]||'Try "I feel happy," "log cramps," or "just talk." You can also pick a quick reply.';
   replyInput.focus({preventScroll:true});return;
  }
  if(next.key==='talk'){casual(line);return;}
  if(next.key==='home'){choose();return;}
  const topic=next.key==='desire'?desireTopic:topics.find(t=>t[0]===next.key);
  if(replyTopic==='pill'&&next.key==='pill'){
   replyNotice.textContent=M.packDay(getData(),pillDate)?.scheduled?'Choose Taken or Skipped above to confirm. Nothing has been saved.':'There’s no scheduled tablet for that date. You can choose a different day.';
   return;
  }
  const title=next.key==='dates'&&isOtherBleeding()?'Bleeding dates':topic[1];
  echo(next.key==='desire'?'A private check-in':next.values?.length?next.values.join(', '):title);
  ask(next.key,0,next.values,next.draft);
 }
 function display(prompt,key='home'){
  lastLookupTopic='';pendingLog=null;cancelReflection();screenRevision++;guidedJournal?.destroy();guidedJournal=null;scene.classList.remove('is-guided-journal','writing-page');
  meta.textContent=key.startsWith('date-plan')?'Date planning · Review before saving':M.pretty(date,{weekday:'short',day:'numeric',month:'long'});
  scene.dataset.topic=key;from.textContent=key==='talk'?'Pia · On device':'Pia';
  localPending='';replyChips.classList.remove('is-expanded');replyChips.scrollLeft=0;
  replyTopic=key;replyDock.hidden=journalMode||key==='notes'||key==='calendar';
  syncAiLabel();
  replyHelp.textContent=key==='talk'?describeTalk():'Only entries you choose to save are kept.';
  scene.classList.toggle('has-reply',!replyDock.hidden);
  scene.classList.toggle('quick-checkin',key==='home'||key==='talk'||key==='date-plan');
  question.textContent=prompt;question.dataset.replySource=prompt?'local':'';activeMessage.style.display=prompt?'':'none';replyChips.replaceChildren();answers.replaceChildren();footer.replaceChildren();error.textContent='';replyNotice.textContent='';
  answers.className='talk-answers';
  if(scene.isConnected){updateMascot();if(prompt){question.focus({preventScroll:true});choiceMotion(question);}
   if(transcript.childElementCount)requestAnimationFrame(()=>{if(scene.isConnected&&!sheet.open)question.scrollIntoView({block:'nearest'});});
  }
 }
 function completed(summary,topic){
  changed=true;current=getData().entries[date]||{};
  if(topic==='dates')initial=M.periodOn(getData(),dateStart)||null;
  if(journalMode){if(summary==='Journal entry saved')journalSaved();else journalComposer(topic==='desire'?summary+'. Want to write a little more?':'Mood updated. Want to write a little more?');return}
  display('I’ve saved that. Want to log anything else?');
  answers.append(node('p',summary,'talk-reply'));
  footer.append(primary('Log something else',()=>choose('What else would you like to log?')),button('Done',close));
 }
 function commitLog(fn,caption,submit,topic,said){return commit(fn,caption,submit,topic,said,true)}
 async function commit(fn,caption,submit,topic,said=caption,journalLog=false){
  if(pending)return;pending=true;submit.disabled=true;closeButton.disabled=true;scene.setAttribute('aria-busy','true');
  try{if(await save(fn,null,{render:false,journalLog,...(topic==='mood'?{moodLog:{date,scope:disclosedMoodScope}}:{})})&&scene.isConnected){echo(said);completed(caption,topic)}}
  finally{pending=false;closeButton.disabled=false;scene.setAttribute('aria-busy','false');if(submit.isConnected)submit.disabled=false;onSettled()}
 }
 function patchValue(key,val){return x=>{
  const row={...(x.entries[date]||{})};
  if(val===''||(Array.isArray(val)&&!val.length&&key!=='symptoms'))delete row[key];else row[key]=val;
  if(row.mood||row.energy||row.flow||row.notes||row.desire||Array.isArray(row.symptoms))x.entries[date]=row;else delete x.entries[date];
 }}
 function showDateMarkers(key){
  if(getData().settings.demo||!saveDateMarkers){choose();return}
  const sex=key==='sex',ovulation=key==='ovulation';
  const title=sex?'Sex':ovulation?'Ovulation estimate':'Private date markers';
  display(title,'calendar');
  const state=getData().calendarMarks?.[date]||{};
  const form=node('form',null,'talk-form');
  const help=sex?'Categories stay on this device. If calendar sharing is on, your partner can see that sex was logged.':
   ovulation?'Your estimate replaces the automatic one for this cycle. It can be shared on your linked calendar. It does not confirm ovulation.':
   'Mark a personal event. Leave it blank to remove it. Only visible on this device.';
  const input=sex||ovulation?field('checkbox',key,'yes'):field('text','marker',state.marker||'',{maxLength:80,autocomplete:'off'});
  input.checked=Boolean(sex?state.sex:state.ovulationEstimate);
  form.append(node('p',help,'talk-hint'),sex||ovulation?add(node('label',null,'choice'),input,node('span',sex?'Sex logged':'Mark my estimate for this day')):label('Private label',input));
  const options=node('fieldset',null,'talk-choices');
  if(sex){
   options.append(node('legend','Categories (optional)'));
   for(const value of M.sexCategories){
    const box=field('checkbox','categories',value);box.checked=state.categories?.includes(value)||false;
    options.append(add(node('label',null,'choice'),box,node('span',value)));
   }
   input.onchange=()=>{options.hidden=!input.checked};input.onchange();form.append(options);
  }
  const action=node('button',sex?'Save sex log':ovulation?'Save estimate':'Save date markers','primary');action.type='submit';
  form.append(action);answers.append(form);
  form.onsubmit=async event=>{
   event.preventDefault();if(pending)return;
   const patch=sex?{sex:input.checked,categories:new FormData(form).getAll('categories')}:ovulation?{ovulationEstimate:input.checked}:{marker:input.value};
   pending=true;action.disabled=closeButton.disabled=true;scene.setAttribute('aria-busy','true');
   try{
    await saveDateMarkers(date,patch);
    if(scene.isConnected){
     changed=true;display(title+' saved.','calendar');
     footer.append(primary('Done',close),button('Edit',()=>showDateMarkers(key)));
    }
   }catch(e){error.textContent=e.message}
   finally{pending=false;closeButton.disabled=action.disabled=false;scene.setAttribute('aria-busy','false');onSettled()}
  };
  footer.append(button('Back',()=>{if(!pending)choose()}));
 }
 let flowChoice;
 function ask(key,part=0,typedValues=null,noteDraft){
  if(['calendar','sex','ovulation'].includes(key)){showDateMarkers(key);return}
  if(key==='discharge'){
   display('Discharge','calendar');
   answers.append(dischargeForm(H,getData(),date,(fn,action)=>commitLog(fn,'Discharge saved',action,key),
    fn=>confirmSheet('Remove this discharge entry?','All dates in this range will be removed.',async()=>{
     if(await save(fn,null,{render:false})){sheet.close();completed('Discharge removed',key)}
    })));
   footer.append(button('Back',()=>choose()));return;
  }
  if(key==='flow'){flowChoice=typedValues?.[0];ask('dates');return}
  if(key==='desire'&&!canLogDesire()){if(journalMode)journalComposer();else choose();return}
  if(key==='pill'){
   const now=M.dateKey(),pack=M.packDay(getData(),pillDate),status=getData().pills[pillDate];
   if(part===1){
    display('Which day would you like to log?','pill');
    const f=node('form',null,'talk-form'),input=field('date','dose-date',typedValues?'':pillDate,{max:now,required:true}),next=node('button','Continue','primary');
    next.type='submit';f.onsubmit=e=>{e.preventDefault();pillDate=input.value;echo(M.pretty(pillDate));ask('pill',0,typedValues)};add(f,label('Pill date',input),next);answers.append(f);footer.append(button('Back',()=>{if(typedValues)choose();else ask('pill')}));return;
   }
   if(!pack){
    display('I don’t see a pack for that day.','pill');
    answers.append(node('p','Set up the schedule from your own pack before logging a pill.','talk-hint'));
    footer.append(primary('Set up a pack',()=>{packEditor();sheet.addEventListener('close',()=>{if(scene.isConnected)ask('pill')},{once:true,signal:events.signal})}),button('Choose another day',()=>ask('pill',1)),button('Back',()=>choose()));return;
   }
   display(pack.scheduled?'Did you take your pill?':'There’s no tablet scheduled for that day.','pill');
   const packInfo=M.pretty(pillDate)+' · Pack day '+pack.day, state=status==='taken'?'Already logged as taken.':status==='skipped'?'Already logged as skipped.':'';
   answers.append(node('p',packInfo+(state?' · '+state:''),'talk-hint'));
   if(pack.scheduled){
    if(typedValues?.[0])answers.append(node('p','You said you '+(typedValues[0]==='taken'?'took':'skipped')+' your pill. Pick the matching button to save it.','talk-hint'));
    const row=node('div',null,'talk-topics');
    for(const [value,text] of [['taken','Taken'],['skipped','Skipped']]){
     const b=button(text,()=>commitLog(x=>M.dose(x,pillDate,value,now),'Pill logged as '+value,b),'primary');
     b.setAttribute('aria-pressed',String(status===value));row.append(b);
    }
    answers.append(row);
    if(status){const b=button('Undo pill entry',()=>commit(x=>M.dose(x,pillDate,null,now),'Pill entry cleared',b));answers.append(b);}
   }
   footer.append(button('Choose another day',()=>ask('pill',1)),button('Back',()=>choose()));return;
  }
  const [,title,,prompt]=key==='desire'?desireTopic:topics.find(t=>t[0]===key);
  if(key==='dates'&&dateStart>dateEnd)dateEnd=dateStart;
  display(part===1?'What’s the last day you want to record?':key==='desire'&&date!==M.dateKey()?'How was your sex drive that day, compared with usual?':prompt,key);
  const form=node('form',null,'talk-form');
  answers.append(form);
  const action=node('button',key==='dates'?(part?'Save dates':'Continue'):'Save '+(key==='notes'?'note':key==='desire'?'sex drive':key),'primary');action.type='submit';
  if(key==='dates'){
   const latest=M.dateKey(), dateInput=field('date',part?'end':'start',part?dateEnd:dateStart,{max:latest,min:part?dateStart:'',required:true});
   const flow=periodFlow(label,flowChoice??initial?.flow);
   form.append(label(part?'Last day':'Start date',dateInput));
   if(!initial&&isOtherBleeding())form.append(node('p','Pill-break bleeding and spotting can be recorded separately from natural periods.','talk-hint'));
   if(initial)form.prepend(node('p','Editing the saved dates from '+M.pretty(initial.start)+' to '+M.pretty(initial.end)+'.','talk-hint'));
   if(!part){
    const type=node('select');type.name='kind';type.required=true;
    for(const [value,text] of [['','Choose the type of bleeding'],['period','Natural period'],['bleeding','Other bleeding (pill-break, spotting, or unsure)']]){
     const option=node('option',text);option.value=value;type.append(option);
    }
    const defaultKind=()=>cycleDateKind(getData(),dateInput.value||date,dateInput.value||date);
    type.value=dateKindChoice??initial?.kind??defaultKind()??'';
    type.onchange=()=>{dateKindChoice=type.value;flow.update(type.value)};
    dateInput.onchange=()=>{if(!initial&&!dateKindChoice)type.value=defaultKind()??'';flow.update(type.value)};
    form.append(label('Record as',type),flow.root);flow.update(type.value);
    if(initial){
     const newLabel=isOtherBleeding()?'Log separate bleeding':'Log a separate period';
     footer.append(button(newLabel,()=>{if(!pending){initial=null;flowChoice=undefined;dateKindChoice=null;dateStart=dateEnd='';ask('dates')}},'quiet'));
    }
    const ongoing=button('Still ongoing',()=>{
     if(!form.reportValidity())return;
     dateStart=dateInput.value;dateEnd=latest;
     commitLog(x=>M.periodRecord(x,{id:initial?.id||crypto.randomUUID(),kind:dateKindChoice||initial?.kind||cycleDateKind(x,dateStart,latest),start:dateStart,end:latest,ongoing:true,flow:flow.read()},latest),'Dates saved · recorded through today',ongoing,'dates');
    });
    form.append(node('p','Still ongoing? Loom can save the dates through today. Update the record later when it ends.','talk-hint'),ongoing);
   }
   form.onsubmit=e=>{
    e.preventDefault();if(part===0){flowChoice=flow.read();dateStart=dateInput.value;if(dateEnd<dateStart)dateEnd=dateStart;echo('Start date: '+M.pretty(dateStart));ask(key,1);return}
    dateEnd=dateInput.value;
    commitLog(x=>M.periodRecord(x,{id:initial?.id||crypto.randomUUID(),kind:dateKindChoice||initial?.kind||cycleDateKind(x,dateStart,dateEnd),start:dateStart,end:dateEnd,flow:flowChoice},latest),'Dates saved · '+M.pretty(dateStart)+' to '+M.pretty(dateEnd),action,'dates');
   };
  }else if(key==='notes'){
   const notes=Object.assign(node('textarea'),{name:'notes',autocomplete:'off',spellcheck:false,value:noteDraft??(current.notes||''),maxLength:1800,rows:4,placeholder:'A few words are enough.'});
   notes.setAttribute('autocorrect','off');form.append(label('Private note',notes));
   footer.append(button('Write with Pia',e=>{const draft=notes.value;openGuidedJournal(e.currentTarget,()=>ask('notes',0,null,draft),()=>ask('notes'))},'journal-guided-link'));
   form.onsubmit=e=>{e.preventDefault();const value=notes.value.trim();if(!value&&!current.notes){error.textContent='Write a note, or go back to skip this.';return}commit(patchValue(key,value),value?'Private note saved':'Private note cleared',action,null,value?'A private note':'Clear the private note',Boolean(value))};
  }else if(key==='mood'){
   disclosedMoodScope=date===M.dateKey()?moodShareScope():null;
   form.append(node('p',disclosedMoodScope?'Today’s listed mood shares automatically with your linked partner. Custom mood text and journal notes stay private.':'This mood stays on this device.','talk-hint'));
   const picker=createMoodPicker({node,initial:typedValues?.[0]??current.mood,onChange:value=>{
    action.disabled=!value;updateMascot({mood:value||''});
   }});
   for(const chip of picker.element.querySelectorAll(':scope > .loom-mood-quick [data-mood]')){
    const {src}=resolveMascotAppearance(null,date,{mood:chip.dataset.mood});
    chip.prepend(Object.assign(node('img',null,'mood-flower'),{src,alt:'',width:55,height:55}));
   }
   form.append(picker.element);
   action.disabled=!picker.value;
   if(typedValues?.length){updateMascot({mood:picker.value||''});form.append(node('p','Check that this matches what you meant, then save if it looks right.','talk-hint'))}
   const actions=node('div',null,'mood-save-actions');
   if(current.mood){
    const clear=button('Clear mood',()=>commitLog(patchValue('mood',''),'Mood cleared',clear,'mood'),'quiet');actions.append(clear);
   }
   actions.append(action);form.append(actions);
   form.onsubmit=e=>{
    e.preventDefault();if(!picker.value)return;
    commitLog(patchValue('mood',picker.value),moodLabel(picker.value),action,'mood');
   };
  }else{
   const multiple=key==='symptoms', vals=multiple?M.symptoms:choices[key];
   const fieldset=node('fieldset',null,'talk-choices'+(multiple?' many loom-symptom-choices':''));fieldset.setAttribute('aria-label',title);
   if(multiple)form.append(node('p','Choose any that apply, or select None today. Your answers stay on this device.','talk-hint'));
   let none;
   const symptomIcon=value=>({'None today':'close','Tender breasts':'mood','Fatigue':'energy','Spotting':'flow','Mood changes':'mood','Headache':'personal','Sleep changes':'moon'}[value]||'symptoms');
   if(multiple){
    none=field('checkbox','no-symptoms','yes');
    none.checked=typedValues?typedValues.length===0:Array.isArray(current.symptoms)&&current.symptoms.length===0;
    none.onchange=()=>{if(none.checked)for(const input of fieldset.querySelectorAll('[name=symptom]'))input.checked=false};
    fieldset.append(add(node('label',null,'choice'),none,floralIcon('close','symptom-glyph'),node('span','None today')));
   }
   if(key==='desire'){
    const hint=node('p','Optional. Choose what feels right for you, or skip. Saved only on this device.','talk-hint');hint.id='talk-desire-hint';fieldset.setAttribute('aria-describedby',hint.id);form.append(hint);
   }
   for(const value of !multiple&&current[key]?[...vals,'']:vals){
    const i=field(multiple?'checkbox':'radio',multiple?'symptom':key,value);
    i.checked=typedValues?(typedValues.includes(value)||multiple&&typedValues.length>0&&Boolean(current.symptoms?.includes(value))):multiple?Boolean(current.symptoms?.includes(value)):current[key]===value;
    if(multiple)i.onchange=()=>{if(i.checked)none.checked=false};
    if(key==='energy'){
     if(i.checked&&typedValues)updateMascot({[key]:i.value});
     i.onchange=()=>{if(i.checked)updateMascot({[key]:i.value})};
    }
    const option=add(node('label',null,'choice'),i,multiple&&floralIcon(symptomIcon(value),'symptom-glyph'));
    if(!value)option.classList.add('clear-choice');
    if(value&&(key==='energy'||key==='flow')){
     const meter=node('span',null,'choice-level');meter.setAttribute('aria-hidden','true');
     vals.forEach((_,level)=>meter.append(floralIcon(key,level<=vals.indexOf(value)?'filled':'empty')));
     option.append(meter);
    }
    add(fieldset,add(option,node('span',value||'Clear entry')));
   }
   form.append(fieldset);
   if(typedValues?.length)form.append(node('p','Check that this matches what you meant, then save if it looks right.','talk-hint'));
   form.onsubmit=e=>{
    e.preventDefault();const f=new FormData(form), value=multiple?f.getAll('symptom'):f.get(key);
    if(value===null||multiple&&!value.length&&!none.checked){error.textContent=multiple?'Pick a symptom, choose None today, or go back to skip.':'Pick an answer, or go back to skip this.';return}
    if(key==='desire'&&value!==''&&!vals.includes(value)){error.textContent='Choose an answer, or skip.';return}
    const text=key==='desire'?(value?'Sex drive saved':'Sex drive entry cleared'):multiple?(value.join(', ')||'No symptoms logged'):value||'Entry cleared';
    commit(patchValue(key,value),text,action,key,key==='desire'?'A private check-in':text,true);
   };
  }
  if(key!=='mood')form.append(action);
  footer.append(button(key==='desire'?'Skip':'Back',()=>{if(pending)return;if(key==='dates'&&part===1)ask(key,0);else if(journalMode)journalComposer();else choose()} ,'quiet'));
 }
 const events=new AbortController();
 for(const type of ['online','offline','storage'])window.addEventListener(type,syncAiLabel,{signal:events.signal});
 const startGuided=startTopic==='journal-guided';
 if(startGuided)display('Opening Write with Pia…','notes');
 else if(journalMode)journalComposer(undefined,manualJournal);else if(startTopic==='date-plan'&&datePlanning)startDatePlan(datePlanning.initial||{});else if(startTopic)ask(startTopic);else choose();
 main.append(scene);
 if(startGuided)void openGuidedJournal(null,()=>journalComposer(undefined,true),()=>journalComposer(undefined,true),'Write on my own');
 const release=mountMascot(stage,()=>mood,reduce,{getSkin:()=>skin});
 const viewport=window.visualViewport;
 if(viewport){
  const updateKeyboard=()=>scene.style.setProperty('--loom-checkin-keyboard',
   (document.activeElement===replyInput?Math.max(0,innerHeight-viewport.height-viewport.offsetTop):0)+'px');
  for(const name of ['resize','scroll'])viewport.addEventListener(name,updateKeyboard,{signal:events.signal});
  for(const name of ['focus','blur'])replyInput.addEventListener(name,updateKeyboard,{signal:events.signal});
 }
 question.focus({preventScroll:true});
 return ()=>{cancelReflection();events.abort();guidedJournal?.destroy();release();};
}
