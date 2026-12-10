import {getCode,parseCode,newShare,encryptUpdate,decryptUpdate,moods,support} from './partner-crypto.js';
import {guides} from './guides.js';
import {floralIcon} from './floral-icons.js';
const ownKey='loom-partner-publisher-v1', readerKey='loom-partner-reader-v1';
const relay='/api/partner-share', production='https://loom.chaoticstudio.workers.dev/';
const stamp=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const remove=k=>{try{localStorage.removeItem(k)}catch{}};
const safeStoredOwner=()=>{try{const p=JSON.parse(get(ownKey)||'null');return parseCode(getCode(p))&&/^[A-Za-z0-9_-]{43}$/u.test(p.owner)?p:null}catch{return null}};
function el(tag,text,cl){const x=document.createElement(tag);if(text)x.textContent=text;if(cl)x.className=cl;return x}
function add(x,...kids){x.append(...kids.filter(Boolean));return x}
function btn(text,run,cls='quiet'){const x=el('button',text,cls);x.type='button';x.onclick=run;return x}
const heading=(label,title,body)=>add(el('header',null,'title'),el('p',label,'eyebrow'),el('h1',title),body&&el('p',body,'muted'));
const panel=(title,...body)=>add(el('section',null,'panel'),el('h2',title),...body);
const label=(name,x)=>add(el('label',null,'field'),el('span',name),x);
const status=()=>{const n=el('p',null,'muted partner-status');n.setAttribute('role','status');return n};
async function exchange(action,p,fields={}){
 const response=await fetch(relay,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
  signal:AbortSignal.timeout(9000),headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action,slot:p.slot,...(action==='read'?{}:{owner:p.owner}),...fields})});
 if(response.status===404){const e=Error('This sharing code has expired or was turned off.');e.code='expired';throw e}
 if(response.status===429)throw Error('Too many requests. Please try again in a minute.');
 if(!response.ok||!response.headers.get('Content-Type')?.includes('application/json'))throw Error('Partner sharing is unavailable right now.');
 return response.json();
}
const copied=async(input,info)=>{
 try{await navigator.clipboard.writeText(input.value);info.textContent='Copied.'}
 catch{input.focus();input.select();info.textContent='Selected. Copy the code to share it.'}
};
export function mountPartnerSettings(main,{goBack,suggestedMood}={}){
 const root=add(el('div',null,'loom-partner-view'),btn('Back to Settings',goBack),
  heading('YOUR CHOICE','Partner sharing','Choose exactly what Loom shows. Nothing from your journal or memory is shared.'));
 main.append(root);
 if(window.LoomAndroid){
  root.append(panel('Open Loom in your browser',el('p','Partner sharing currently runs on Loom web. Your Android journal stays on your phone.','muted'),
   btn('Open Loom web',()=>window.LoomAndroid.openSource(production),'primary')));return;
 }
 const info=status(), shareBox=el('div'), form=el('form'), mood=el('select'), help=el('select');
 const addOptions=(select,items)=>{for(const [value,text] of items){const o=el('option',text);o.value=value;select.append(o)}};
 addOptions(mood,[['','Do not share a mood'],...moods.map(v=>[v,v])]);
 addOptions(help,[['','Do not share a suggestion'],...Object.entries(support)]);
 const preview=el('p','Choose a mood or a way your partner can support you.','muted');
 const describe=()=>{preview.textContent=[mood.value&&'Feeling: '+mood.value,help.value&&'How to help: '+support[help.value]].filter(Boolean).join(' · ')||'Choose a mood or a way your partner can support you.';send.disabled=!(mood.value||help.value)};
 const send=el('button','Share today’s update','primary');send.type='submit';
 form.append(label('How are you feeling?',mood),label('What would help?',help),el('p','What your partner will see','eyebrow'),preview,send);
 if(moods.includes(suggestedMood))form.insertBefore(btn('Use today’s logged mood',()=>{mood.value=suggestedMood;describe()}),form.children[1]);
 mood.onchange=help.onchange=describe;describe();
 function connection(){
  shareBox.replaceChildren();
  const p=safeStoredOwner();if(!p)return;
  const code=el('input',null,'partner-code');code.readOnly=true;code.value=getCode(p);code.spellcheck=false;code.autocomplete='off';
  shareBox.append(panel('Your partner code',el('p','Send it privately to your partner. Anyone with this code can read the updates you share until you turn it off or it expires after 14 days.','muted'),
   label('Sharing code',code),add(el('div',null,'toolbar'),btn('Copy code',()=>copied(code,info)),btn('Turn off sharing',async e=>{
    if(!confirm('Turn off this partner code? They will no longer be able to view shared updates.'))return;
    const button=e.currentTarget;button.disabled=true;
    try{await exchange('revoke',p);remove(ownKey);connection();info.textContent='Sharing is off.'}
    catch(err){if(err.code==='expired'){remove(ownKey);connection();info.textContent='This code is no longer active.'}else info.textContent=err.message}
    finally{button.disabled=false}
   }))));
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!mood.value&&!help.value)return;
  const original=send.textContent;send.disabled=mood.disabled=help.disabled=true;send.textContent='Sharing…';
  try{
   const p=safeStoredOwner()||newShare();
   localStorage.setItem(ownKey,JSON.stringify(p));
   await exchange('publish',p,await encryptUpdate(p,{mood:mood.value,help:help.value,day:stamp()}));
   connection();info.textContent='Updated. Your partner can refresh Today to see it.';
  }catch(err){if(err.code==='expired'){remove(ownKey);connection();info.textContent='Your old code expired. Select Share today’s update to create a new code.'}else info.textContent=err.message}
  finally{mood.disabled=help.disabled=false;send.textContent=original;describe()}
 };
 const join=el('form'),input=el('input',null,'partner-code'),joinStatus=status(),joinBtn=el('button','Open partner view','primary');
 input.autocomplete='off';input.spellcheck=false;input.maxLength=80;input.placeholder='Paste the code they shared';joinBtn.type='submit';join.append(label('Partner sharing code',input),joinBtn,joinStatus);
 join.onsubmit=async e=>{
  e.preventDefault();const p=parseCode(input.value);if(!p){joinStatus.textContent='Paste the full Loom sharing code.';return}
  joinBtn.disabled=true;
  try{const response=await exchange('read',p);if(response.snapshot)await decryptUpdate(p,response.snapshot);
   localStorage.setItem(readerKey,getCode(p));location.reload()
  }catch(err){joinStatus.textContent=err.message}finally{joinBtn.disabled=false}
 };
 root.append(panel('Share a check-in',el('p','Your update lasts up to 48 hours. Loom never sends new updates automatically.','muted'),form,info),shareBox,
  panel('Have a code from your partner?',el('p','Opening partner view keeps this device’s personal journal separate.','muted'),join));connection();
}
const responseTips={
 'Steady':'Ask how their day is going and what they’d enjoy doing together.',
 'Happy':'Share the moment. Ask what made today feel good.',
 'Low energy':'Offer something easy, like handling a small task, and ask what sounds best.',
 'Irritable':'Give them room if they want it. Ask rather than guessing what is wrong.',
 'Tender':'A quiet check-in or a little reassurance may be welcome. Ask first.',
 'Overwhelmed':'Try a simple choice: would they like company, quiet, or practical help?'
};
const partnerGuides=[
 ['Check in without guessing','Try “How are you feeling right now?” and listen to the answer. A shared mood is a starting point, not a forecast.'],
 ['Offer one specific thing','Ask whether they’d prefer company, space, or a hand with a task. Make it easy to say no.']
];
export function isPartnerView(){return Boolean(!window.LoomAndroid&&parseCode(get(readerKey)))}
export function mountPartnerView({main,tabs}){
 const p=parseCode(get(readerKey));if(!p)return false;
 document.documentElement.dataset.loomPartner='true';tabs.hidden=false;tabs.inert=false;
 let page='Today',snapshot=null,msg='Checking for a shared update…',generation=0,busy=false,darkMode=get('loom-partner-theme')||'system';
 const device=matchMedia('(prefers-color-scheme: dark)');
 function theme(){document.documentElement.dataset.theme=(darkMode==='dark'||darkMode==='system'&&device.matches)?'dark':'light'}
 device.addEventListener('change',theme);theme();
 const root=el('div',null,'loom-partner-view');
 tabs.replaceChildren(...['Today','Guides','Settings'].map(name=>{
  const b=btn('',()=>{page=name;render();main.focus({preventScroll:true});window.scrollTo(0,0)},'tab');
  b.dataset.tab=name;b.setAttribute('aria-label',name);return add(b,floralIcon(name.toLowerCase(),'tab-glyph'),el('span',name));
 }));
 function render(){
  for(const b of tabs.children)b.setAttribute('aria-current',b.dataset.tab===page?'page':'false');
  main.dataset.page='Partner'+page;
  if(!root.isConnected)main.replaceChildren(root);root.replaceChildren();
  if(page==='Guides'){
   root.append(heading('PARTNER GUIDES','Small ways to show up','Support starts with a conversation.'));
   const shelf=panel('Support and cycle basics');shelf.classList.add('partner-guides');
   for(const [t,v] of partnerGuides)shelf.append(add(el('details'),el('summary',t),el('p',v,'muted')));
   const g=guides.find(g=>g.id==='cycle-days');if(g){
    const a=el('a','Read the NHS guide to periods','quiet external');a.href=g.source;a.target='_blank';a.rel='noopener noreferrer';
    shelf.append(add(el('details'),el('summary','Understand cycle days'),el('p',g.short,'muted'),...g.body.map(text=>el('p',text,'muted')),a));
   }root.append(shelf);return;
  }
  if(page==='Settings'){
   const select=el('select');for(const mode of ['system','light','dark']){
    const o=el('option',mode[0].toUpperCase()+mode.slice(1));o.value=mode;select.append(o)}
   select.value=darkMode;select.onchange=()=>{darkMode=select.value;try{localStorage.setItem('loom-partner-theme',darkMode)}catch{}theme()};
   root.append(heading('PARTNER VIEW','Settings','No access to your partner’s journal, memory, cycle logs or profile.'),
    panel('Appearance',label('Theme',select)),panel('Connection',btn('Disconnect and return to my Loom',()=>{
     if(!confirm('Disconnect this device from your partner’s updates?'))return;
     remove(readerKey);location.reload();
    })));return;
  }
  const portrait=el('img',null,'partner-portrait');portrait.src='./assets/peony.webp';portrait.alt='';portrait.width=184;portrait.height=184;
  const mood=snapshot?.mood,help=snapshot?.help, fresh=snapshot?.day===stamp();
  root.append(heading('WITH LOOM','Partner Today','A little more understanding, one check-in at a time.'),
   add(el('section',null,'partner-hero'),portrait,el('p','A NOTE FROM LOOM','eyebrow'),
    el('h2',mood?(fresh?'They shared that they’re feeling ':'Last shared mood: ')+mood.toLowerCase():help?'Your partner shared what would help.':'Let them tell you how they feel.'),
    el('p',snapshot?(fresh?'Shared today. ':'Shared '+snapshot.day+'. ')+'Feelings can change. Check in before making plans.':'There is no shared mood to interpret.','muted')));
  if(help)root.append(panel('How they’d like support',el('p',support[help])));
  if(mood)root.append(panel('A way to check in',el('p',responseTips[mood])));
  const live=status();live.textContent=msg;const refresh=btn('Refresh update',()=>load());refresh.disabled=busy;root.append(add(el('div',null,'toolbar'),refresh,live));
 }
 async function load(){
  if(busy)return;busy=true;const current=++generation;
  try{const z=await exchange('read',p);const next=z.snapshot?await decryptUpdate(p,z.snapshot):null;if(current!==generation)return;
   snapshot=next;msg=next?'':'No recent update has been shared.'}
  catch(err){if(current!==generation)return;snapshot=null;msg=err.message}
  finally{if(current===generation){busy=false;if(page==='Today')render()}}
 }
 window.loomBack=()=>{if(page==='Today')return false;page='Today';render();return true};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 setInterval(()=>{if(!document.hidden)load()},60_000);
 render();load();return true;
}
