let available;
export function mountAskLoom({container,openSheet,node,add,button,sourceLink}){
 if(!container)return;
 available??=fetch('./api/ask',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(2500)}).then(async r=>r.ok&&(await r.json()).available===true).catch(()=>false);
 available.then(ok=>{if(!container.isConnected)return;if(ok)container.append(button('Ask Loom',open,'guide-library-path'));else if(new URLSearchParams(location.search).get('ask')==='1')container.append(node('p','The Ask Loom pilot is not available here. You can still read the guides above.','muted'))});
 function open(){
  const question=node('textarea');question.rows=3;question.maxLength=350;question.required=true;question.autocomplete='off';
  const consent=node('input');consent.type='checkbox';consent.required=true;
  const form=node('form'),response=node('section',null,'stack');response.setAttribute('aria-live','polite');
  const send=node('button','Find a sourced answer','primary');send.type='submit';
  add(form,node('p','Ask a general question about cycles, moods, or pill tracking. Loom finds a matched reading, not a diagnosis or dosing advice. If you need urgent help, contact local emergency services rather than waiting for Loom.','muted'),
   add(node('label',null,'field'),node('span','Your question'),question),
   add(node('label',null,'choice'),consent,node('span','I agree to send this question to NVIDIA. My setup answers and journal stay on this device. I won’t include names or other private details.')),send,response);
  openSheet('EDUCATIONAL PREVIEW','Ask Loom',form);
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
 }
}
