let available;
export function mountAskLoom({container,openSheet,node,add,button,sourceLink,getPresence,suggested,article,openReflection,online=true}){
 if(!container)return;
 const launch=button('Ask Loom',open,'guide-library-path');
 launch.setAttribute('aria-haspopup','dialog');
 container.append(launch);

 function open(){
  const p=getPresence();
  const shell=node('section',null,'stack loom-ask-shell');
  const badge=add(node('header',null,'loom-presence'),Object.assign(node('img'),{src:'./assets/peony.webp',alt:'',width:76,height:76}),
   add(node('div'),node('p',p.label,'eyebrow'),node('h3',p.greet),node('p',p.prompt,'muted'),p.cycleLabel&&node('p',p.cycleLabel,'loom-presence-context')));
  badge.dataset.tone=p.style;
  badge.dataset.daypart=p.time;
  const readings=suggested?.(p.guide)||[];
  const options=add(node('div',null,'stack'),
    button('Take a private moment',openReflection,'quiet row-button'),
    readings.length&&node('h3','A few things to explore'),
    ...readings.map(g=>button(g.title,()=>article(g.id),'quiet row-button')));
  const remote=node('section',null,'stack');
  add(shell,badge,options,remote);openSheet('YOUR LOOM GUIDE','Ask Loom',shell);
  if(!online)return;
  available??=fetch('./api/ask',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(2500)}).then(async r=>r.ok&&(await r.json()).available===true).catch(()=>false);
  available.then(ok=>{
   if(!remote.isConnected)return;
   if(ok)remote.append(button('Ask an educational question',()=>remote.replaceChildren(compose()),'primary'));
   else if(new URLSearchParams(location.search).get('ask')==='1')remote.append(node('p','Online questions are not available here. The local guide still works.','muted'));
  });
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
   send.disabled=true;response.replaceChildren(node('p','Looking for a relevant reading…','muted'));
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
}
