import {createLoomLoader} from './loom-loader.js';
import {isPrivateGuideQuery,SEARCH_EXAMPLES,searchLoomGuides,syncGuideSearchCache} from './loom-guide-search.js';
import {answerLocalQuestion,applyLocalLog,isPersonalAsk,previewLocalLog} from './loom-local-answers.js';

let available;
export function mountAskLoom({container,openSheet,node,add,button,sourceLink,getPresence,suggested,article,openReflection,online=true,getData,getToday,saveLocal,openGuided,
 showLauncher=true,searchOnOpen=false,mode='default',renderReading,present,chatState,getAvatar=()=> './assets/peony.webp'}){
 if(!container)return;
 let refreshOpenSearch;
 container.addEventListener('loom:readings',()=>{syncGuideSearchCache();refreshOpenSearch?.()});
 const launch=button('Ask Loom',open,'guide-library-path');
 launch.setAttribute('aria-haspopup','dialog');
 if(showLauncher)container.append(launch);

 function open({focusSearch=false}={}){
  refreshOpenSearch=null;
  const p=getPresence();
  const display=(eyebrow,content)=>present?present(content):openSheet(eyebrow,'Ask Loom',content);
  syncGuideSearchCache();
  const insight=mode==='insight-reading';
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
  let lastQuery='';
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
    output.replaceChildren(...[said,replied('No guides match that search. Try a shorter keyword, topic tag or an exact guide ID.')].filter(Boolean));return;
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
  query.addEventListener('input',()=>{lastQuery='';if(chatState){chatState.query=query.value;chatState.submitted=false}output.replaceChildren()});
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
  if(getData().settings.discreet)local.append(node('p','Discreet Home is on. Reveal private records just for this Ask Loom session.','muted'),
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
   }catch{response.replaceChildren(node('p','Ask Loom didn’t return an answer. You can still browse Guides.','muted'))}
   finally{send.disabled=false}
  });
  return form;
 }
 return open;
}
