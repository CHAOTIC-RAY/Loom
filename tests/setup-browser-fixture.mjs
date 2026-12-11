export async function reachWelcomeName(evaluate){
 for(let i=0;i<90;i++){
  const arrived=await evaluate(`(()=>{
   if(document.getElementById('loom-welcome-first-name'))return true;
   const next=[...document.querySelectorAll('.loom-welcome-dock button')].find(b=>['Next','Skip for now','Continue for myself'].includes(b.textContent.trim()));
   next?.click();return false;
  })()`);
  if(arrived)return;
  await new Promise(resolve=>setTimeout(resolve,120));
 }
 throw Error('Could not complete the required walkthrough');
}
export async function seedCompletedTour(cdp,evaluate,base){
 const seedUrl=new URL('manifest.webmanifest',base).href;
 await cdp('Page.navigate',{url:seedUrl});
 for(let i=0;i<100;i++){
  try{if(await evaluate('location.href==='+JSON.stringify(seedUrl)))break}catch{}
  await new Promise(resolve=>setTimeout(resolve,35));
 }
 const seeded=await cdp('Runtime.evaluate',{expression:'import("/storage.js").then(s=>s.dismissWelcomeTour()).then(()=>true)',awaitPromise:true,returnByValue:true});
 if(seeded.exceptionDetails||seeded.result?.value!==true)throw Error('Could not seed walkthrough state');
}

// Complete the required name step with synthetic data in browser fixtures.
export async function completeWelcomeName(evaluate){
 await reachWelcomeName(evaluate);
 await evaluate(`(()=>{const input=document.getElementById('loom-welcome-first-name');
  if(!input)throw Error('Expected the walkthrough name step');
  input.value='Sample';input.dispatchEvent(new Event('input',{bubbles:true}));
  const next=[...document.querySelectorAll('#main button')].find(b=>['Continue to setup','Open Partner mode'].includes(b.textContent.trim()));
  if(!next)throw Error('Expected name submit in the walkthrough');next.click();return true;
 })()`);
}
