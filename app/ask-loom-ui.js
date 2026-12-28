import {parsePartnerDateRequest} from './loom-partner-dates-model.js';
import {acceptsNutritionDraft,nutritionDraftOffer,nutritionTrackerUnavailable,parseNutritionDraft} from './loom-nutrition-intent.js';
import {createLoomLoader} from './loom-loader.js';
import {aiConnectionType,guideDraftDisclosure,guideDraftsEnabled,guideDraftsSupported,openRouterGuide,openRouterGuideTopic,openRouterUnlocked,
 requestGuideDraft,setGuideDraftsEnabled} from './loom-casual-client.js';
import {guideDraftTopic,nearbyDraftTopics} from './loom-ai-guide.js';
import {bundledSourceGuide} from './loom-guide-evidence.js';
import {isPrivateGuideQuery,SEARCH_EXAMPLES,searchLoomGuides,syncGuideSearchCache} from './loom-guide-search.js';
import {answerLocalQuestion,applyLocalLog,isPersonalAsk,previewLocalLog} from './loom-local-answers.js';

let available;
const localTopicCues=[
 ['period dates',/\b(?:periods?|cycle dates?|bleeding)\b/iu],['pill',/\b(?:pills?|dose|tablet)\b/iu],
 ['mood',/\b(?:mood|feel|felt|feelings?)\b/iu],['energy',/\benergy\b/iu],
 ['symptoms',/\bsymptoms?\b/iu],['flow',/\bflow\b/iu],['journal note',/\b(?:journal|diary|notes?)\b/iu],
 ['sexual desire',/\b(?:libido|sex drive|sexual desire)\b/iu]
];
const followUpDate=/^(?:(?:and|what about|how about)\s+)?(today|yesterday|this week|last week|(?:last|past)\s+\d{1,2}\s+days?|\d{4}-\d{2}-\d{2})[?.!]?$/iu;
function localTopic(question){
 if(/\b(?:preferences?|settings|memory|setup)\b/iu.test(question))return '';
 const named=localTopicCues.filter(([,test])=>test.test(question)).map(([key])=>key);
 // Feel/felt can describe energy or flow, not just mood.
 if(named.includes('mood')&&named.length>1&&!/\bmoods?\b/iu.test(question))named.splice(named.indexOf('mood'),1);
 return named.length===1?named[0]:'';
}
export function mountAskLoom({container,openSheet,node,add,button,sourceLink,getPresence,suggested,article,openReflection,online=true,getData,getToday,saveLocal,openGuided,openNutritionDraft,openPartnerDateDraft,
 showLauncher=true,searchOnOpen=false,mode='default',renderReading,present,chatState,getAvatar=()=> './assets/peony.webp'}){
 if(!container)return;
 let refreshOpenSearch;
 function canDraft(){
  const settings=getData?.()?.settings;
  return !settings?.demo&&!settings?.discreet&&guideDraftsSupported()&&aiConnectionType()==='shared'&&navigator.onLine!==false;
 }
 function eligibleTopic(query){
  const topic=guideDraftTopic(query);
  return topic&&(canDraft()||bundledSourceGuide(topic))?topic:'';
 }
 const nearby=query=>nearbyDraftTopics[guideDraftTopic(query)]||['Period pain','Cycle basics'];
 const noGuideText='I couldn’t find a matching guide. Here are a few nearby topics to try.';
 function draftFallback(turn,topic,announce=()=>{}){
  const result=node('div',null,'stack loom-guide-draft-result');
  const content=node('div',null,'stack');
  result.append(content);content.setAttribute('aria-live','polite');
  const fallback=bundledSourceGuide(topic);
  let consentOptions;
  function show(value){
   const generated=value.kind==='guide-draft';
   const sections=value.sections.map(({heading,text,reference})=>add(node('section',null,'loom-guide-draft-section'),
    node('h4',heading),node('p',text+' ['+reference+']')));
   const citations=add(node('ol',null,'loom-guide-draft-sources'),...value.references.map(({title,url})=>
    add(node('li'),sourceLink(title+' ↗',url))));
   const card=add(node('article',null,'stack loom-local-record loom-guide-chat-card loom-guide-draft'),
    node('p',generated?'AI-assembled guide':'Source-backed guide','eyebrow'),node('h3',value.title),
    node('p','For general education. This guide is not clinically reviewed or personal medical advice.','muted'),
    ...sections,node('h4','References'),citations);
   card.dataset.guideOrigin=generated?'ai':'sources';
   content.replaceChildren(card);
  }
  // Local checked evidence is immediately useful, including on an older Worker,
  // with the shared AI quota exhausted, or offline. Never label it AI-generated.
  if(fallback)show(fallback);
  function generate(){
   if(!result.isConnected||!canDraft()||!guideDraftsEnabled()||!topic||isPrivateGuideQuery(turn.query))return;
   consentOptions?.remove();
   if(!fallback)content.replaceChildren(node('p','Putting together a short guide from checked sources…','muted'));
   turn.draftRequest??=requestGuideDraft(topic);
   void turn.draftRequest.then(value=>{
    if(!result.isConnected||!guideDraftsEnabled()||!canDraft())return;
    if(value){
     if(value.kind==='guide-draft'||!fallback){show(value);announce(value.title+' is ready.')}
    }else if(!fallback)content.replaceChildren(node('p','I couldn’t find enough checked material to make a short guide right now. The related topics above are still available.','muted'));
   });
  }
  if(canDraft()&&guideDraftsEnabled())queueMicrotask(generate);
  else if(canDraft()){
   const consent=button('Allow AI guides',()=>{
    if(!setGuideDraftsEnabled(true)){
     consentOptions.replaceChildren(node('p','Your choice couldn’t be saved on this device. No AI request was sent.','muted'));return;
    }
    generate();
   },'quiet');
   consentOptions=add(node('details',null,'loom-guide-chat-fold'),node('summary','Try an AI-assembled guide'),
    node('p',guideDraftDisclosure,'muted'),consent);
   consentOptions.open=!fallback;
   result.append(consentOptions);
  }
  return result;
 }
 container.addEventListener('loom:readings',()=>{syncGuideSearchCache();refreshOpenSearch?.()});
 const launch=button('Ask Pia',open,'guide-library-path');
 launch.setAttribute('aria-haspopup','dialog');
 if(showLauncher)container.append(launch);

 function open({focusSearch=false}={}){
  refreshOpenSearch=null;
  const p=getPresence();
  const display=(eyebrow,content)=>present?present(content):openSheet(eyebrow,'Ask Pia',content);
  syncGuideSearchCache();
  const insight=mode==='insight-reading';
  if(chatState&&present){
   const conversation=composeGuideConversation(p,insight);
   display('YOUR LOOM GUIDE',conversation);
   if(focusSearch)conversation.querySelector('input')?.focus({preventScroll:true});
   return;
  }
  const shell=node('section',null,'stack loom-ask-shell'+(insight?' loom-insight-reading':''));
  const badge=add(node('header',null,'loom-presence'),Object.assign(node('img'),{src:getAvatar(),alt:'',width:76,height:76}),
   add(node('div'),node('p',p.label,'eyebrow'),node('h3',p.greet),node('p',p.prompt,'muted'),p.cycleLabel&&node('p',p.cycleLabel,'loom-presence-context')));
  badge.dataset.tone=p.style;
  badge.dataset.daypart=p.time;
  const readings=suggested?.(p.guide)||[];
  const local=node('section',null,'stack loom-local-ask');
  const search=node('section',null,'stack');
  if(insight||searchOnOpen||focusSearch)search.append(composeGuideSearch({focus:false}));
  else search.append(button('Find a guide',()=>search.replaceChildren(composeGuideSearch()),'primary'));
  local.append(button('Ask or log from my records',()=>local.replaceChildren(composeLocal()),'primary'));
  const suggestions=add(node('div',null,'stack'),
    readings.length&&node('h3','A few things to explore'),
    ...readings.map(g=>button(g.title,()=>article(g.id),'quiet row-button')));
  if(insight){
   add(shell,badge,search,renderReading?.(),suggestions);
   display('YOUR LOOM READING COMPANION',shell);
   if(focusSearch)shell.querySelector('.loom-guide-search input')?.focus({preventScroll:true});
   return;
  }
  const options=add(node('div',null,'stack'),
    button('Take a private moment',openReflection,'quiet row-button'),
    suggestions);
  const remote=node('section',null,'stack');
  add(shell,badge,search,local,options,remote);display('YOUR LOOM GUIDE',shell);
  if(focusSearch)shell.querySelector('.loom-guide-search input')?.focus({preventScroll:true});
  if(!online)return;
  available??=fetch('./api/ask',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(2500)}).then(async r=>r.ok&&(await r.json()).available===true).catch(()=>false);
  available.then(ok=>{
   if(!remote.isConnected)return;
   if(ok)remote.append(button('Ask an educational question',()=>remote.replaceChildren(compose()),'primary'));
   else if(new URLSearchParams(location.search).get('ask')==='1')remote.append(node('p','Online questions are not available here. The local guide still works.','muted'));
  });
 }
 function composeGuideConversation(p,insight){
  const personal=Boolean(insight&&getData&&getToday);
  const personalAnswers=new Map();
  let revealed=false,lastRecordTopic='',pendingFood=null;
  let findingGuides=!personal||Boolean(chatState.askGuideMode);
  const shell=node('section',null,'loom-ask-shell loom-guide-chat loom-guide-search'+(insight?' loom-insight-reading':''));
  const form=node('form',null,'loom-guide-chat-form');
  const output=node('div',null,'loom-guide-search-results');
  output.setAttribute('role','log');output.setAttribute('aria-label','Guide search conversation');output.setAttribute('aria-live','off');
  const status=node('p',null,'loom-chat-sr');status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
  const query=Object.assign(node('input'),{
   type:'search',id:'loom-guide-chat-input',name:'loom-guide-search',required:true,maxLength:160,autocomplete:'off',spellcheck:false,
   placeholder:'Message Loom',value:chatState.submitted?chatState.query||'':''
  });
  query.setAttribute('enterkeyhint','send');query.setAttribute('autocorrect','off');query.setAttribute('aria-describedby','loom-guide-chat-privacy');
  const label=Object.assign(node('label','Guide keyword, tag, or ID','loom-chat-sr'),{htmlFor:query.id});
  const submit=Object.assign(node('button','Send','primary'),{type:'submit'});
  submit.setAttribute('aria-label','Search guides');
  const advisory=node('p','Guide search stays on this device.','loom-guide-chat-privacy muted');
  advisory.id='loom-guide-chat-privacy';
  const composer=add(node('div',null,'loom-guide-chat-dock'),advisory,add(node('div',null,'loom-chat-composer'),add(node('div',null,'field'),label,query),submit));
  const avatar=()=>Object.assign(node('img'),{src:getAvatar(),alt:'',width:42,height:42});
  const loomMessage=(text,extra,className='')=>add(
   node('div',null,'loom-chat-turn is-loom'+(className?' '+className:'')),avatar(),
   add(node('div',null,'loom-chat-bubble'),node('p','Loom','eyebrow'),node('p',text),extra)
  );
  const quick=(label,controls)=>{
   const group=add(node('div',null,'loom-chat-choices loom-guide-chat-quick'),...controls);
   group.setAttribute('role','group');group.setAttribute('aria-label',label);return group;
  };
  const chip=(text,onClick)=>button(text,onClick,'quiet loom-chat-choice');
  const guideQuick=()=>quick('Search guide topics',[
   ...SEARCH_EXAMPLES.map(tag=>chip(tag,()=>sendGuide(tag))),
   personal&&chip('Back to my records',()=>switchMode(false))
  ]);
  const recordQuick=()=>quick('Personal insights',[
   ...[
    ['Mood today','What was my mood today?'],['Cycle dates','When was my last period?'],
    ['Pill log','Did I log my pill today?'],['Energy today','What was my energy today?']
   ].map(([name,text])=>chip(name,()=>sendPersonal(text,name))),
   chip('Find a guide',()=>switchMode(true))
  ]);
  function revealControl(){
   if(!getData()?.settings?.discreet||revealed)return null;
   return add(node('div',null,'loom-guide-chat-reveal'),
    node('p','Discreet Home is on. Reveal your saved records only if you want to.', 'muted'),
    chip('Show records for this session',()=>{
     revealed=true;
     shell.querySelectorAll('.loom-guide-chat-reveal').forEach(n=>n.hidden=true);
     status.textContent='Saved records can be shown in this chat session. Pick a topic or send a question.';
    }));
  }
  const introActions=personal?add(node('div'),node('p','I can look up check-ins and dates you saved on this device.','muted'),
   recordQuick(),revealControl()):guideQuick();
  const opening=loomMessage(personal?'What would you like to know about yourself today?':
   'What would you like to read about? Pick a topic or send me a keyword.',introActions,'loom-presence loom-guide-chat-opening');
  opening.dataset.tone=p.style;opening.dataset.daypart=p.time;
  const info=node('div',null,'loom-guide-chat-tools');
  const shelf=renderReading?.();
  if(shelf){
   const folding=add(node('details',null,'loom-guide-chat-fold loom-guide-chat-shelf'),node('summary','Your reading shelf'),shelf);
   folding.open=Boolean(insight||shelf.querySelector('[aria-label^="Continue reading:"]'));
   const shelfHeading=shelf.querySelector('h3');
   if(insight&&shelfHeading?.textContent==='Your reading shelf'){
    shelfHeading.classList.add('loom-chat-sr');
    const note=shelf.querySelector('p');
    if(note)note.textContent='Open a guide to pick up where you left off later.';
   }
   info.append(folding);
  }
  const extras=node('div',null,'stack loom-guide-chat-extras');
  if(getData&&getToday&&saveLocal){
   const local=node('div',null,'stack loom-local-ask');
   local.append(button('Ask or log from my records',()=>local.replaceChildren(composeLocal()),'quiet row-button'));
   extras.append(local);
  }
  if(openReflection)extras.append(button('Take a private moment',openReflection,'quiet row-button'));
  for(const guide of (suggested?.(p.guide)||[]))extras.append(button(guide.title,()=>article(guide.id),'quiet row-button'));
  if(extras.childElementCount)info.append(add(node('details',null,'loom-guide-chat-fold'),node('summary','More from Pia'),extras));
  const turns=chatState.guideTurns??=[];
  if(!turns.length&&chatState.submitted&&chatState.query&&!isPrivateGuideQuery(chatState.query)){
   turns.push({id:1,query:chatState.query});chatState.guideTurnSequence=1;
  }
  const nextID=()=>chatState.guideTurnSequence=(chatState.guideTurnSequence||0)+1;

  function itemCard(guide,turn){
   const citations=add(node('div',null,'loom-local-source muted'),
    node('span','Source: '+guide.sourceLabel),node('span',guide.reviewLabel));
   if(guide.savedOffline)citations.append(node('span','Saved offline'+(guide.savedDate?' on '+guide.savedDate:'')+'; see publisher for updates.'));
   const tags=add(node('div',null,'loom-chat-choices loom-guide-chat-tags'),...guide.tags.map(tag=>
    button(tag,()=>sendGuide(tag),'quiet loom-chat-choice')));
   tags.setAttribute('role','group');tags.setAttribute('aria-label','Topics for '+guide.title);
   const reference=guide.type==='reference';
   const open=reference?sourceLink('Open book reference',guide.source):button('Open guide',()=>article(guide.id),'quiet row-button');
   open.id='loom-guide-chat-'+turn.id+'-'+guide.id;
   open.setAttribute('aria-label',(reference?'Open book reference: ':'Open guide: ')+guide.title);
   return add(node('article',null,'loom-local-record loom-guide-chat-card'),node('p',guide.topic,'eyebrow'),
    node('h3',guide.title),guide.summary&&node('p',guide.summary),citations,open,tags.childElementCount&&tags);
  }
  function buildTurn(turn){
   const wrapper=node('section',null,'loom-guide-chat-exchange');
   wrapper.dataset.turn=String(turn.id);
   let message='';
   if(turn.mode==='guide-switch'||turn.mode==='record-switch'){
    const guide=turn.mode==='guide-switch';
    message=guide?'What topic would you like a guide about?':'What would you like to look up in your saved records?';
    wrapper.append(loomMessage(message,guide?guideQuick():recordQuick()));
   }else if(turn.mode==='personal'){
    const result=personalAnswers.get(turn.id);
    message=result?.message||'That private result stays in the view where you asked. Ask again to look it up.';
    const extras=result?.food?quick('Food log review',[chip('Review food log',()=>openNutritionDraft(result.food))]):result?.locked?revealControl():result?.suggestions?.length?quick('Try a record question',result.suggestions.slice(0,2).map(text=>chip(text,()=>sendPersonal(text)))):null;
    wrapper.append(add(node('div',null,'loom-chat-turn is-you'),add(node('p',null,'loom-chat-bubble'),
     node('span','You: ','loom-chat-sr'),node('span',turn.label))),loomMessage(message,extras));
    if(result?.items?.length){
     const cards=result.items.map(item=>add(node('article',null,'loom-local-record loom-guide-chat-card'),
      node('h3',item.label),node('p',item.text,'loom-local-text'),add(node('div',null,'loom-local-source muted'),
      node('span',item.source),item.date&&Object.assign(node('time',item.date),{dateTime:item.date}))));
     wrapper.append(add(node('div',null,'loom-guide-chat-materials'),...cards));
    }
   }else if(turn.blocked){
    message='Guide search is for general topics, not your records. Try a topic like period pain, or use Ask or log from my records under More from Pia.';
    wrapper.append(loomMessage(message,quick('Try a general topic',[chip('Period pain',()=>sendGuide('Period pain'))])));
   }else{
    const matches=searchLoomGuides(turn.query);
    message=matches.length?'I found '+matches.length+(matches.length===1?' matching guide.':' matching guides.'):
     noGuideText;
    wrapper.append(add(node('div',null,'loom-chat-turn is-you'),add(node('p',null,'loom-chat-bubble'),
     node('span','You: ','loom-chat-sr'),node('span',turn.query))),loomMessage(message,matches.length?null:quick('Try another guide topic',[
     ...nearby(turn.query).map(text=>chip(text,()=>sendGuide(text)))
    ])));
    if(matches.length)wrapper.append(add(node('div',null,'loom-guide-chat-materials'),...matches.map(g=>itemCard(g,turn))));
    const fallbackTopic=!matches.length?eligibleTopic(turn.query):'';
    if(fallbackTopic)wrapper.append(draftFallback(turn,fallbackTopic,message=>{status.textContent=message}));
    const topic=matches.length&&!getData?.()?.settings?.demo&&!getData?.()?.settings?.discreet&&openRouterUnlocked()?openRouterGuideTopic(turn.query):null;
    if(topic){
     const result=node('div',null,'stack');result.setAttribute('aria-live','polite');
     const ask=button('Ask AI to pick a source-linked guide',async()=>{
      if(ask.disabled)return;ask.disabled=true;result.textContent='Looking for a guide…';
      try{
       const id=await openRouterGuide(topic);if(!wrapper.isConnected)return;
       const selected=id&&searchLoomGuides('id:'+id).find(g=>g.id===id&&g.type==='guide');
       if(!selected){result.textContent='AI guide selection is unavailable. You can still use the local results above.';return;}
       result.replaceChildren(node('p','AI selection from Loom’s source-linked library. Not a diagnosis or treatment recommendation.','muted'),itemCard(selected,{id:turn.id+'-ai'}));
      }catch{result.textContent='AI guide selection is unavailable. You can still use the local results above.';}
      finally{ask.disabled=false;}
     },'quiet');
     const consent=node('p','Selecting a guide with AI sends the topic “'+topic+'” to OpenRouter. Your records stay on this device.','muted');
     consent.id='loom-guide-select-notice-'+turn.id;ask.setAttribute('aria-describedby',consent.id);
     wrapper.append(add(node('div',null,'loom-guide-ai'),consent,ask,result));
    }
   }
   return {wrapper,message};
  }
  function push(turn){
   turns.push(turn);
   if(turns.length>6){personalAnswers.delete(turns.shift().id);output.firstElementChild?.remove();}
   const {wrapper,message}=buildTurn(turn);
   output.append(wrapper);
   status.textContent=message;
   requestAnimationFrame(()=>{if(wrapper.isConnected)wrapper.scrollIntoView({block:'start',behavior:'instant'})});
  }
  function setMode(guide){
   findingGuides=guide;
   if(guide)lastRecordTopic='';
   chatState.askGuideMode=guide;
   query.placeholder=guide?'Message Loom':'Ask about your records';
   label.textContent=guide?'Guide keyword, tag, or ID':'Question about your saved records';
   advisory.textContent=!guide?'Record lookups stay on this device.':
    canDraft()&&guideDraftsEnabled()?'Local search · AI fallback shares an approved topic and public sources.':
    openRouterUnlocked()&&!getData?.()?.settings?.demo&&!getData?.()?.settings?.discreet?'Local search · Optional AI selection shares a broad topic.':'Guide search stays on this device.';
  }
  function switchMode(guide){
   setMode(guide);
   query.value='';
   push({id:nextID(),mode:guide?'guide-switch':'record-switch'});
  }
  function sendGuide(value){
   const text=value.trim().slice(0,160);
   if(!text)return;
   setMode(true);
   const blocked=isPrivateGuideQuery(text);
   const turn=blocked?{id:nextID(),blocked:true}:{id:nextID(),query:text};
   chatState.query=blocked?'':text;chatState.submitted=!blocked;
   query.value='';
   push(turn);
  }
  function readPersonal(text){
   const follow=text.match(followUpDate);
   if(follow&&!lastRecordTopic)return {
    message:'Which saved topic should I check for that date? Choose mood, cycle dates, pill log or energy.',
    suggestions:['What was my mood today?','What was my energy yesterday?']
   };
   const lookup=follow?'Show my '+lastRecordTopic+' '+follow[1]:text;
   const result=answerLocalQuestion(lookup,getData(),{now:getToday(),revealed});
   // Only a local category is remembered in this view, never a raw question.
   if(!result.locked&&!follow){
    lastRecordTopic=result.items?.length||/^Which date should I check\?|^No matching records/iu.test(result.message)?
     localTopic(lookup):'';
   }
   return result;
  }
  function sendPersonal(value,suggestedLabel){
   const text=value.trim().slice(0,160);
   if(!text)return;
   setMode(false);
   const turn={id:nextID(),mode:'personal',label:suggestedLabel||'Look up my records'};
   const answer=/^(?:please\s+)?(?:log|record|save|add)\s/iu.test(text)?
    {message:'I did not change your journal. Use Ask or log from my records under More from Pia to save an entry.'}:
    readPersonal(text);

   // Only the neutral turn label can survive this mounted view, not the typed
   // question or the sensitive saved result.
   personalAnswers.set(turn.id,answer);
   chatState.query='';chatState.submitted=false;
   query.value='';
   push(turn);
  }

  function sendNutrition(food){
   const turn={id:nextID(),mode:'personal',label:'Food log request'};
   pendingFood=openNutritionDraft?food:null;
   personalAnswers.set(turn.id,openNutritionDraft?{message:nutritionDraftOffer,food}:{message:nutritionTrackerUnavailable});
   chatState.query='';chatState.submitted=false;query.value='';push(turn);
  }
  refreshOpenSearch=()=>{
   if(!shell.isConnected||!turns.at(-1)?.query)return;
   const current=output.lastElementChild;
   if(current?.contains(document.activeElement))return;
   const turn=buildTurn(turns.at(-1)).wrapper;
   current?.replaceWith(turn);
  };
  setMode(findingGuides);
  form.addEventListener('submit',event=>{
   event.preventDefault();
   const text=query.value.trim();
   const dateDraft=openPartnerDateDraft&&parsePartnerDateRequest(text,getToday());
   if(dateDraft){query.value='';openPartnerDateDraft(dateDraft);return;}
   if(pendingFood&&acceptsNutritionDraft(text)){query.value='';openNutritionDraft(pendingFood);pendingFood=null;return;}
   pendingFood=null;
   const food=parseNutritionDraft(text);
   if(food){sendNutrition(food);return;}
   if(personal&&/^find (?:a )?guide(?:s)?[.!]?$/iu.test(text)){switchMode(true);return}
   if(personal&&/^(?:back to )?my records[.!]?$/iu.test(text)){switchMode(false);return}
   if(findingGuides||/^(?:id\s*:|#|guide\s*:)/iu.test(text)){sendGuide(text.replace(/^guide\s*:\s*/iu,''));return}
   sendPersonal(text);
  });
  for(const turn of turns)output.append(buildTurn(turn).wrapper);
  queueMicrotask(()=>{
   const viewport=window.visualViewport,root=shell.closest('main');
   if(!viewport||!root||!shell.isConnected)return;
   const controller=new AbortController(),signal=controller.signal;
   const watch=new MutationObserver(()=>{if(!shell.isConnected){watch.disconnect();controller.abort()}});
   watch.observe(root,{childList:true});
   const update=()=>{
    if(!shell.isConnected)return;
    const inset=document.activeElement===query?Math.max(0,innerHeight-viewport.height-viewport.offsetTop):0;
    shell.style.setProperty('--loom-guide-keyboard',inset+'px');
   };
   viewport.addEventListener('resize',update,{passive:true,signal});
   viewport.addEventListener('scroll',update,{passive:true,signal});
   query.addEventListener('focus',update,{signal});query.addEventListener('blur',update,{signal});
   update();
  });
  add(shell,add(node('section',null,'loom-guide-chat-thread'),opening,info,output,status),add(form,composer));
  return shell;
 }
 function composeGuideSearch({focus=true}={}){
  const section=node('section',null,'stack loom-guide-search');
  const form=node('form',null,'stack');
  const query=node('input');query.type='search';query.name='loom-guide-search';query.maxLength=160;
  query.required=true;query.autocomplete='off';query.spellcheck=false;query.placeholder='e.g. period pain or cycle-days';
  if(chatState)query.value=chatState.query||'';
  const output=node('section',null,'stack loom-guide-search-results');output.setAttribute('aria-live','polite');
  const submit=node('button','Search guides','primary');submit.type='submit';
  const picks=add(node('div',null,'loom-local-examples'),...SEARCH_EXAMPLES.map(tag=>
   button(tag,()=>{query.value=tag;run();query.focus()},'quiet')));
  picks.setAttribute('role','group');picks.setAttribute('aria-label','Search guide topics');
  let lastQuery='',lastDraft=null;
  refreshOpenSearch=()=>{if(section.isConnected&&lastQuery&&lastQuery===query.value.trim())run()};
  function run(){
   lastQuery=query.value.trim();
   if(chatState){chatState.query=lastQuery;chatState.submitted=Boolean(lastQuery)}
   const said=chatState&&lastQuery?add(node('div',null,'loom-chat-turn is-you'),node('p',lastQuery,'loom-chat-bubble')):null;
   const replied=text=>chatState?add(node('div',null,'loom-chat-turn is-loom'),add(node('div',null,'loom-chat-bubble'),node('p','Loom','eyebrow'),node('p',text))):node('p',text,'muted');
   if(!lastQuery){output.replaceChildren();return;}
   if(isPrivateGuideQuery(lastQuery)){
    output.replaceChildren(node('p','Guide search looks up general topics, not your records. Try a keyword like “period pain”, or use Ask or log from my records.','muted'));return;
   }
   const matches=searchLoomGuides(lastQuery);
   if(!matches.length){
    const choices=add(node('div',null,'loom-local-examples'),...nearby(lastQuery).map(text=>
     button(text,()=>{query.value=text;run();query.focus()},'quiet')));
    const fallbackTopic=eligibleTopic(lastQuery);
    if(lastDraft?.query!==lastQuery)lastDraft={query:lastQuery};
    output.replaceChildren(...[said,replied(noGuideText),choices,fallbackTopic&&draftFallback(lastDraft,fallbackTopic)].filter(Boolean));return;
   }
   const rows=matches.map(g=>{
    const citations=add(node('div',null,'loom-local-source muted'),
     node('span','Source: '+g.sourceLabel),node('span',g.reviewLabel));
    if(g.savedOffline)citations.append(node('span','Saved offline'+(g.savedDate?' on '+g.savedDate:'')+'; see publisher for updates.'));
    const tags=add(node('div',null,'loom-local-examples'),...g.tags.map(tag=>
     button(tag,()=>{query.value=tag;run();query.focus()},'quiet')));
    tags.setAttribute('role','group');tags.setAttribute('aria-label','Topics for '+g.title);
    const open=g.type==='reference'?sourceLink('Open book reference',g.source):button('Open guide',()=>article(g.id),'quiet row-button');
    open.setAttribute('aria-label',(g.type==='reference'?'Open book reference: ':'Open guide: ')+g.title);
    return add(node('article',null,'loom-local-record'),node('p',g.topic,'eyebrow'),
     node('h3',g.title),g.summary&&node('p',g.summary),citations,tags,open);
   });
   output.replaceChildren(...[said,replied(matches.length+(matches.length===1?' matching guide':' matching guides')),...rows].filter(Boolean));
  }
  query.addEventListener('input',()=>{lastQuery='';lastDraft=null;if(chatState){chatState.query=query.value;chatState.submitted=false}output.replaceChildren()});
  form.addEventListener('submit',event=>{event.preventDefault();run()});
  const hint=node('p','Search titles, topic tags, or a guide ID. Search stays on this device. These are readings, not personal medical advice.','muted');
  const field=add(node('label',null,'field'),node('span','Guide keyword, tag, or ID'),query);
  if(chatState)add(form,hint,output,picks,add(node('div',null,'loom-chat-composer'),field,submit));
  else add(form,hint,field,submit,picks,output);
  section.append(form);
  if(chatState?.submitted)run();
  if(focus)queueMicrotask(()=>{if(query.isConnected)query.focus()});
  return section;
 }
 function composeLocal(){
  const local=node('section',null,'stack');
  let revealed=false;
  function show(){
   const question=node('textarea');question.rows=2;question.maxLength=500;question.required=true;
   question.autocomplete='off';question.spellcheck=false;
   const result=node('section',null,'stack loom-local-result');result.setAttribute('aria-live','polite');
   const form=node('form');
   const ask=Object.assign(node('button','Check on this device','primary'),{type:'submit'});
   const examples=['Did I log my pill yesterday?','What are my saved preferences?','Log mood today: Happy'];
   const pick=text=>button(text,()=>{question.value=text;result.replaceChildren();question.focus()},'quiet');
   const examplesRow=add(node('div',null,'loom-local-examples'),...examples.map(pick));
   examplesRow.setAttribute('role','group');examplesRow.setAttribute('aria-label','Example questions and commands');
   add(form,node('p','Look up a saved record or tell Loom what to log. Nothing you type here leaves this device.','muted'),
    add(node('label',null,'field'),node('span','Private question or log command'),question),ask,examplesRow,result);
   question.addEventListener('input',()=>result.replaceChildren());
   form.addEventListener('submit',e=>{
    e.preventDefault();if(!question.value.trim())return;
    const data=getData(),now=getToday();
    const food=parseNutritionDraft(question.value);
    if(food){
     question.value='';
     result.replaceChildren(node('p',openNutritionDraft?nutritionDraftOffer:nutritionTrackerUnavailable));
     if(openNutritionDraft)result.append(button('Review food log',()=>openNutritionDraft(food),'primary'));
     return;
    }
    const preview=previewLocalLog(question.value,data,{now,revealed});
    if(preview.kind==='guided'){
     result.replaceChildren(node('p',preview.message),button('Open guided logger',()=>openGuided(preview.date,preview.topic),'quiet'));return;
    }
    if(preview.kind==='preview'){
     const error=node('p','','error');error.setAttribute('role','alert');
     const card=add(node('section',null,'loom-local-record'),node('p','REVIEW BEFORE SAVING','eyebrow'),node('h3',preview.label),
      preview.end&&preview.end!==preview.date?node('p',preview.value):add(node('p'),Object.assign(node('time',preview.date),{dateTime:preview.date}),node('span',' · '+preview.value)),
      preview.replace&&node('p','This will replace the saved '+preview.label.toLowerCase()+' for this date.','muted'));
     const confirm=button('Save to my journal',async()=>{
      if(confirm.disabled||!card.isConnected)return;
      confirm.disabled=true;question.disabled=true;
      try{
       if(await saveLocal(x=>applyLocalLog(x,preview,{now:getToday()}),'Loom record saved')){
        result.replaceChildren(node('p',preview.label+' saved for '+preview.date+'.'));question.value='';
       }
      }finally{confirm.disabled=false;question.disabled=false}
     },'primary');
     result.replaceChildren(add(card,error,confirm,button('Cancel',()=>{result.replaceChildren();question.focus()},'quiet')));return;
    }
    const answer=answerLocalQuestion(question.value,data,{now,revealed});
    const rows=answer.items.map(entry=>add(node('article',null,'loom-local-record'),
     node('h3',entry.label),node('p',entry.text,'loom-local-text'),
     add(node('div',null,'loom-local-source muted'),node('span',entry.source),entry.date&&Object.assign(node('time',entry.date),{dateTime:entry.date}))));
    result.replaceChildren(node('p',answer.message),...rows,...answer.suggestions.map(pick));
   });
   local.replaceChildren(form);question.focus();
  }
  if(getData().settings.discreet)local.append(node('p','Discreet Home is on. Reveal private records just for this Ask Pia session.','muted'),
   button('Show records for this session',()=>{revealed=true;show()},'primary'));
  else queueMicrotask(show);
  return local;
 }
 function compose(){
  const question=node('textarea');question.rows=3;question.maxLength=350;question.required=true;question.autocomplete='off';
  const consent=node('input');consent.type='checkbox';consent.required=true;
  const form=node('form'),response=node('section',null,'stack');response.setAttribute('aria-live','polite');
  const send=node('button','Find a sourced answer','primary');send.type='submit';
  add(form,node('p','Ask a general question about cycles, moods, sexual health, or using Loom. For private reflection, use Take a private moment instead.','muted'),
   add(node('label',null,'field'),node('span','Your question'),question),
   add(node('label',null,'choice'),consent,node('span','I agree to send this question to NVIDIA if needed. My memory, setup answers, and journal are not attached. I won’t include names or other private details.')),send,response);
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   if(!consent.checked||!question.value.trim()||send.disabled)return;
   if(isPersonalAsk(question.value)||/^\s*(?:log|record|save|add)\b/i.test(question.value)){
    response.replaceChildren(node('p','That looks like a private question or log. It was not sent. Use Ask or log from my records instead.','muted'));return;
   }
   send.disabled=true;response.replaceChildren(createLoomLoader('Looking for a relevant reading.',{compact:true}));
   try{
    const r=await fetch('./api/ask',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:question.value.trim(),consent:true}),signal:AbortSignal.timeout(15_000)});
    if(!r.ok)throw Error();
    const result=await r.json();
    if(typeof result?.answer!=='string')throw Error();
    const links=(Array.isArray(result.sources)?result.sources:[]).flatMap(s=>{
     try{const url=new URL(s.url);return url.protocol==='https:'&&typeof s.title==='string'?[sourceLink(s.title,url.href)]:[]}catch{return []}
    });
    response.replaceChildren(node('p',result.answer),...links);
    if(typeof result.disclaimer==='string')response.append(node('p',result.disclaimer,'muted'));
   }catch{response.replaceChildren(node('p','Ask Pia didn’t return an answer. You can still browse Guides.','muted'))}
   finally{send.disabled=false}
  });
  return form;
 }
 return open;
}
