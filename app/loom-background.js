import {pickPhoto} from './loom-photo-input.js';
import {SCENES,SCENE_BY_ID,FILTERS,ACCENTS,FINISHES,MOTION,DEFAULT_BACKGROUND,normalizeBackground,sceneProgress,sceneAccent,sceneGlassProfile,photoAccent,visibleSceneStrength,paintScene} from './loom-background-scenes.js';

const filterCss={natural:'none',pixel:'none',soft:'blur(6px)',mono:'grayscale(1)',warm:'sepia(.48) saturate(1.3)',cool:'hue-rotate(35deg) saturate(.8)',vintage:'sepia(.28) contrast(.83) saturate(.72)',contrast:'contrast(1.25) saturate(1.1)'};
const key=role=>'loom-background-v1:'+role;
const presetKey=role=>'loom-appearance-presets-v1:'+role;
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reduced==='true';
export function readBackground(role,storage=globalThis.localStorage){
 try{return normalizeBackground(JSON.parse(storage.getItem(key(role))))}catch{return {...DEFAULT_BACKGROUND}}
}
export function readAppearancePresets(role,storage=globalThis.localStorage){
 try{
  const raw=JSON.parse(storage.getItem(presetKey(role)));if(!Array.isArray(raw))return [];
  return raw.filter(v=>v&&typeof v.name==='string'&&v.name.trim()&&typeof v.id==='string')
   .slice(0,12).map(v=>({id:v.id,name:v.name.trim().slice(0,36),prefs:presetValues(v.prefs)}));
 }catch{return []}
}
// Named looks reference the single existing local photo. Never duplicate photo bytes.
export function presetValues(prefs){const {photo,...look}=normalizeBackground(prefs);return look}
export function saveAppearancePreset(role,name,prefs,storage=globalThis.localStorage){
 name=String(name).trim().slice(0,36);if(!name)throw Error('Enter a name for this look.');
 const presets=readAppearancePresets(role,storage),existing=presets.find(p=>p.name.toLowerCase()===name.toLowerCase());
 const item={id:existing?.id||globalThis.crypto.randomUUID(),name,prefs:presetValues(prefs)};
 const list=[item,...presets.filter(p=>p.id!==item.id)].slice(0,12);
 storage.setItem(presetKey(role),JSON.stringify(list));return item;
}
export function applyAppearancePreset(preset,current){return normalizeBackground({...preset.prefs,photo:current.photo})}
function pictureData(source){
 for(let size=1024;size>=256;size=Math.floor(size*.8)){
  const ratio=Math.min(1,size/Math.max(source.width,source.height)),canvas=Object.assign(document.createElement('canvas'),{width:Math.max(1,Math.round(source.width*ratio)),height:Math.max(1,Math.round(source.height*ratio))});
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const jpeg=canvas.toDataURL('image/jpeg',.87);if(jpeg.length<950000)return jpeg;
 }
 throw Error('Try a smaller photo.');
}
function surface(root,prefs){
 root.replaceChildren();
 if(prefs.mode==='default')return ()=>{};
 const canvas=document.createElement('canvas');root.append(canvas);
 canvas.style.opacity=String(visibleSceneStrength(prefs,document.documentElement.dataset.theme)/100);
 if(prefs.mode!=='photo'){
  let last=-1,lastW=0,lastH=0;
  return t=>{
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   if(t===last&&w===lastW&&h===lastH)return;
   last=t;lastW=w;lastH=h;
   const scale=Math.min(globalThis.devicePixelRatio||1,1.5);
   if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   }
   const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(scale,0,0,scale,0,0);
   paintScene(ctx,w,h,prefs,t);
  };
 }
 const image=new Image();
 canvas.style.filter=filterCss[prefs.filter]||'none';
 canvas.style.objectFit='cover';
 if(prefs.filter==='pixel')canvas.style.imageRendering='pixelated';
 image.onload=()=>{
  if(!canvas.isConnected)return;
  const ratio=prefs.filter==='pixel'?Math.min(1,60/Math.max(image.width,image.height)):1;
  canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
  canvas.getContext('2d')?.drawImage(image,0,0,canvas.width,canvas.height);
 };
 if(prefs.photo)image.src=prefs.photo;
 return t=>{canvas.style.transform='translateY('+(3-6*t)+'%) scale(1.09)'};
}
// Previewing “App theme” must not inherit an already-applied custom palette.
const paletteTokens=['accent','plum','paper','white','ink','quiet','rule','rose','sage','gold','lav','night-raised','night-on-accent','loom-blossom','loom-blossom-soft','loom-blossom-line','loom-day-fill','loom-day-ink','loom-day-line','loom-halo','loom-dot'];
function previewPalette(root,accent){
 root.dataset.sceneryAccent=accent;
 if(typeof getComputedStyle!=='function')return;
 const base=getComputedStyle(document.documentElement);
 for(const token of paletteTokens){
  const name='--'+token;
  if(accent==='theme')root.style.setProperty(name,base.getPropertyValue(name));
  else root.style.removeProperty(name);
 }
}
// One tiny local sample per photo/filter. It contains no personal log data and never leaves this device.
const photoPaletteCache=new Map();
function resolveAccent(prefs,apply){
 apply(sceneAccent(prefs));
 if(prefs.accent!=='preset'||prefs.mode!=='photo'||!prefs.photo)return;
 const key=prefs.filter+'\0'+prefs.photo;
 if(photoPaletteCache.has(key)){apply(photoPaletteCache.get(key));return}
 const img=new Image();
 img.onload=()=>{
  try{
   const canvas=Object.assign(document.createElement('canvas'),{width:24,height:24}),ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)return;ctx.filter=filterCss[prefs.filter]||'none';
   ctx.drawImage(img,0,0,24,24);const accent=photoAccent(ctx.getImageData(0,0,24,24).data);
   if(photoPaletteCache.size>=4)photoPaletteCache.delete(photoPaletteCache.keys().next().value);
   photoPaletteCache.set(key,accent);apply(accent);
  }catch{/* Keep neutral palette if decoding or filtering is unavailable. */}
 };
 img.src=prefs.photo;
}
// Static, bounded backdrop refraction; never filter the lettering or animate SVG noise.
function applyGlass(root,prefs){
 const g=sceneGlassProfile(prefs),id=root.id==='app'?'loom-app-refraction':'loom-preview-refraction';
 root.dataset.sceneryFinish=prefs.finish;
 root.dataset.originalGlass=String(prefs.mode==='default'&&['auto','soft'].includes(prefs.finish));
 root.style.setProperty?.('--glass-light',g.light+'%');
 root.style.setProperty?.('--glass-dark',g.dark+'%');
 root.style.setProperty?.('--glass-blur',g.blur+'px');
 root.style.setProperty?.('--glass-refraction',g.distortion/100);
 if(typeof document.createElementNS==='function'){
  let svg=root.querySelector('svg[data-glass-filter]');
  if(!svg){
   const ns='http://www.w3.org/2000/svg',create=name=>document.createElementNS(ns,name);
   svg=create('svg');svg.dataset.glassFilter='';svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;pointer-events:none';
   const defs=create('defs'),filter=create('filter');filter.id=id;filter.setAttribute('x','-15%');filter.setAttribute('y','-15%');filter.setAttribute('width','130%');filter.setAttribute('height','130%');filter.setAttribute('color-interpolation-filters','sRGB');
   const noise=create('feTurbulence');noise.setAttribute('type','fractalNoise');noise.setAttribute('baseFrequency','.018 .027');noise.setAttribute('numOctaves','1');noise.setAttribute('seed','7');noise.setAttribute('result','liquid');
   const displacement=create('feDisplacementMap');displacement.setAttribute('in','SourceGraphic');displacement.setAttribute('in2','liquid');displacement.setAttribute('xChannelSelector','R');displacement.setAttribute('yChannelSelector','G');displacement.setAttribute('scale','0');
   filter.append(noise,displacement);defs.append(filter);svg.append(defs);root.prepend(svg);
  }
  svg.querySelector('feDisplacementMap').setAttribute('scale',String(Math.round(g.distortion*.18)));
  root.dataset.liquidDistortion=String(g.distortion>0);
  root.style.setProperty('--glass-svg','url(#'+id+')');
 }
 return g;
}
let refresh=()=>{};
function appScroll(app){
 const main=document.getElementById('main'),doc=document.scrollingElement||document.documentElement;
 // The app normally scrolls with the document. An actual overflowed app-level
 // scroller may own the scroll on another supported layout. Never use dialog or
 // settings-preview scrollers to drive the page's background.
 for(const el of [main,app])if(el&&el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY))return {el,offset:el.scrollTop,extent:el.scrollHeight-el.clientHeight};
 return {el:doc,offset:window.scrollY||doc.scrollTop||0,extent:Math.max(0,doc.scrollHeight-window.innerHeight)};
}
// Native refraction uses only the visible dock rectangle. Never pass pixels or page text.
export function glassBounds(rect,width,height){
 if(!rect||rect.width<=rect.height*2||rect.height<=0||rect.top<=height/2||rect.bottom>height+1||rect.left<0||rect.right>width+1)return [0,0,0,0];
 return [rect.left/width,rect.top/height,rect.width/width,rect.height/height];
}
function watchGlassDock(app){
 const bridge=window.LoomAndroid,tabs=document.getElementById('tabs');
 if(!tabs||!bridge?.glassDock||!window.ResizeObserver)return;
 const opaque=matchMedia('(prefers-reduced-transparency: reduce)');
 let scheduled=0,previous='';
 function update(){
  scheduled=0;
  const sheet=document.querySelector('dialog[open]');
  const dock=sheet?sheet.querySelector('.quiet-sheet-bottom:not([hidden])'):
   document.querySelector('.quiet-actions,.loom-nest-nav,.scenery-apply')||tabs;
  const rect=dock?.getBoundingClientRect();

  const show=['auto','soft'].includes(app.dataset.sceneryFinish)&&!opaque.matches&&!reduced()&&!document.hidden&&
   dock&&getComputedStyle(dock).visibility==='visible';
  const values=glassBounds(show?rect:null,innerWidth,innerHeight);
  const next=values.join(',');
  if(previous!==next){previous=next;bridge.glassDock(...values)}
 }
 function queue(){if(!scheduled)scheduled=requestAnimationFrame(update)}
 new ResizeObserver(queue).observe(tabs);
 const observer=new MutationObserver(queue);
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','data-scenery-finish','data-original-glass','data-layout','hidden']});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduced']});
 window.addEventListener('resize',queue);
 document.addEventListener('visibilitychange',queue);
 opaque.addEventListener?.('change',queue);
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',queue);
 queue();
}
export function startBackground(role){
 const app=document.getElementById('app');if(!app)return;
 const root=document.createElement('div');root.className='loom-scenery';root.setAttribute('aria-hidden','true');app.prepend(root);
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,draw=null,prefs={...DEFAULT_BACKGROUND};
 const update=()=>{if(!draw||frame)return;frame=requestAnimationFrame(()=>{
  frame=0;if(!draw)return;const {offset,extent}=appScroll(app);draw(sceneProgress(offset,extent,prefs,reduced()));
 });};
 refresh=()=>{
  prefs=readBackground(role);
  const active=prefs.mode!=='default'&&(prefs.mode!=='photo'||Boolean(prefs.photo));
  app.classList.toggle('custom-scenery',active);root.hidden=!active;root.replaceChildren();
  draw=active?surface(root,prefs):null;
  const current=prefs;
  app.classList.add('appearance-glass');
  resolveAccent(prefs,accent=>{if(prefs!==current)return;app.dataset.sceneryAccent=accent;document.documentElement.dataset.sceneryAccent=accent;const canvas=root.querySelector('canvas');if(canvas)canvas.style.opacity=String(visibleSceneStrength(prefs,document.documentElement.dataset.theme,accent)/100)});
  applyGlass(app,prefs);
  update();
 };
 refresh();
 watchGlassDock(app);
 window.addEventListener('scroll',update,{passive:true});
 window.addEventListener('resize',update,{passive:true});
 document.addEventListener('scroll',event=>{if(appScroll(app).el===event.target)update()},{capture:true,passive:true});
 media.addEventListener?.('change',update);
 if(typeof ResizeObserver==='function')new ResizeObserver(update).observe(app);
 if(typeof MutationObserver==='function')new MutationObserver(records=>{if(records.some(r=>r.attributeName==='data-theme'))refresh();else update()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-reduced','data-theme']});
}
export function clearBackground(role){try{localStorage.removeItem(key(role));localStorage.removeItem(presetKey(role))}finally{refresh()}}
const skins=[
 ['Rose mist','rose-hour','rose','soft',58,38],
 ['Moonlight','moonlit','lilac','auto',54,28],
 ['In bloom','paper-garden','sage','solid',70,0],
 ['Sea glass','stillwater','ocean','soft',63,45],
 ['Velvet','velvet-bloom','rose','auto',51,20],
 ['Pixel picnic','pixel-meadow','amber','outline',67,0]
].map(([name,mode,accent,finish,strength,distortion])=>({name,prefs:normalizeBackground({mode,accent,finish,strength,distortion,motion:'gentle'})}));
skins.unshift({name:'Loom original',prefs:DEFAULT_BACKGROUND});
const matchesSkin=(look,skin)=>Object.keys(skin.prefs).every(k=>look[k]===skin.prefs[k]);
const lookName=look=>skins.find(skin=>matchesSkin(look,skin))?.name||SCENE_BY_ID[look.mode].name;
function skinArt(node,prefs){
 const canvas=Object.assign(node('canvas',null,'skin-art'),{width:420,height:204});
 canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext?.('2d');
 if(ctx)paintScene(ctx,canvas.width,canvas.height,prefs,1);
 return canvas;
}
export function backgroundControls({node,add,button,onOpen},role){
 const savedLook=readBackground(role),scene=SCENE_BY_ID[savedLook.mode];
 const swatch=node('span',null,'scenery-launcher-swatch');swatch.style.background='linear-gradient(135deg,'+scene.colors.join(',')+')';swatch.setAttribute('aria-hidden','true');
 const open=button('Themes & skins',onOpen);open.classList.add('scenery-open');open.setAttribute('aria-label','Open appearance studio');
 return add(node('div',null,'scenery-settings'),add(node('div',null,'scenery-launcher'),swatch,skinArt(node,['default','photo'].includes(scene.id)?normalizeBackground({mode:'paper-garden'}):savedLook),add(node('div',null,'scenery-launcher-copy'),node('span','CURRENT LOOK','scenery-help'),node('strong',lookName(savedLook),'scenery-launcher-name')),open));
}
export function mountAppearanceStudio({node,add,button,onBack=()=>{}},role){
 let draft=readBackground(role);let selectedCategory='All',browseAll=false;
 const select=(items,value)=>{const picker=node('select');for(const [id,name] of Object.entries(items))picker.append(new Option(name,id));picker.value=value;return picker};
 const field=(title,input)=>add(node('label',null,'field'),node('span',title),input);
 const message=node('p','','muted');message.setAttribute('role','status');
 const categories=['All','Botanical','Atmosphere','Pixel & ASCII','Original'];
 const categoryBar=node('div',null,'scenery-category-bar');categoryBar.setAttribute('aria-label','Filter backgrounds');
 const categoryButtons=categories.map(name=>{
  const b=node('button',name,'scenery-category');b.type='button';b.setAttribute('aria-pressed',String(name===selectedCategory));
  b.onclick=()=>{selectedCategory=name;for(const c of categoryButtons)c.setAttribute('aria-pressed',String(c.textContent===name));updateGallery(true)};
  categoryBar.append(b);return b;
 });
 const gallery=node('div',null,'scenery-library');gallery.setAttribute('aria-label','Background library');
 const filter=select(FILTERS,draft.filter),accent=select(ACCENTS,draft.accent),finish=select(FINISHES,draft.finish),motion=select(MOTION,draft.motion);
 const range=(min,max,v)=>Object.assign(node('input'),{type:'range',min,max,value:v});
 const strength=range(10,70,draft.strength),density=range(1,5,draft.density),sensitivity=range(10,100,draft.sensitivity),opacity=range(75,100,draft.opacity??85),distortion=range(0,100,draft.distortion);
 const glassMode=select({auto:'Automatic · match background',manual:'Custom transparency'},draft.opacity===null?'auto':'manual');
 const frame=node('div',null,'scenery-preview-frame'),preview=node('div',null,'scenery-preview'),scroll=node('div',null,'scenery-preview-scroll');
 preview.setAttribute('aria-hidden','true');scroll.tabIndex=0;scroll.setAttribute('aria-label','Scroll this preview to animate scenery');
 const previewTitle=node('h3','Today');const previewHeader=node('p','YOUR LOOM','eyebrow');
 const sample=(title,copy)=>add(node('div',null,'scenery-sample-card'),node('p',title,'eyebrow'),node('p',copy));
 scroll.append(add(node('div',null,'scenery-preview-heading'),previewHeader,previewTitle),sample('DAILY CHECK-IN','How are you feeling today?'),sample('YOUR GARDEN','Take a minute to breathe.'),sample('QUIET MOMENT','A little softness goes a long way.'),sample('YOUR NOTEBOOK','Take a moment for yourself.'),sample('FULL SCENE','Scroll upward to reverse the motion.'));
 frame.append(preview,scroll);
 const previewHint=node('p','Swipe inside to preview motion','scenery-preview-hint');
 const currentScene=node('strong',SCENE_BY_ID[draft.mode].name,'scenery-current-name');
 const glassLabel=node('span','','scenery-glass-badge');
 const previewHeading=add(node('div',null,'scenery-preview-label'),currentScene,glassLabel);
 let previewDraw=()=>{},previewFrame=0;
 function syncPreview(){const extent=scroll.scrollHeight-scroll.clientHeight;const t=sceneProgress(scroll.scrollTop,extent,draft,reduced());previewDraw(.42+.58*t);}
 function queuePreview(){if(previewFrame)return;previewFrame=requestAnimationFrame(()=>{previewFrame=0;syncPreview()})}
 scroll.addEventListener('scroll',queuePreview,{passive:true});
 const choose=button('Choose a picture',()=>pickPhoto(source=>{
  if(!choose.isConnected)return;
  try{draft.photo=pictureData(source);if(draft.mode==='default'&&draft.distortion===0)draft.distortion=25;draft.mode='photo';changed('Picture ready to preview. Apply to save it.')}catch(e){message.textContent=e.message}
 },e=>{message.textContent=e.message}));
 const remove=button('Remove picture',()=>{delete draft.photo;draft.mode='default';changed('Picture removal is pending. Apply to save.')});
 const photo=add(node('div',null,'stack'),choose,field('Picture filter',filter),remove);
 const valueLabel=(title,input)=>{input.setAttribute('aria-label',title);const output=node('output',String(input.value),'scenery-range-value');const lab=add(node('label',null,'field scenery-range-field'),add(node('div',null,'scenery-range-label'),node('span',title),output),input);return {lab,output}};
 const intensityValue=valueLabel('Background intensity',strength),densityValue=valueLabel('Scene density',density),sensitivityValue=valueLabel('Scroll sensitivity',sensitivity);
 const intensity=intensityValue.lab,dLevel=densityValue.lab,sLevel=sensitivityValue.lab;
 const motionField=field('Motion',motion),accentField=field('Accent palette',accent),finishField=field('Card finish',finish);
 const opacityModeField=field('Glass transparency',glassMode),opacityValue=valueLabel('Card opacity',opacity),distortionValue=valueLabel('Liquid distortion',distortion);
 const accentSwatch=node('div',null,'scenery-palette-preview');accentSwatch.setAttribute('aria-label','Current accent preview');
 const accentName=node('span',null,'scenery-help');accentSwatch.append(node('i'),node('i'),node('i'),accentName);
 const glassHelp=node('p','Automatic chooses readable opacity for your scene. Distortion bends the scenery behind glass, not the text.','scenery-help');
 const presetName=Object.assign(node('input'),{type:'text',placeholder:'Name your look',maxLength:36});
 const saved=select({'':'Choose a saved look'},'');
 const save=button('Save custom preset',()=>{
  try{const item=saveAppearancePreset(role,presetName.value,draft);presetName.value='';refreshSaved(item.id);message.textContent='Saved your custom look on this device.'}
  catch(e){message.textContent=e.message||'Could not save this look.'}
 });
 const load=button('Preview saved look',()=>{
  const item=readAppearancePresets(role).find(p=>p.id===saved.value);if(!item)return;
  draft=applyAppearancePreset(item,draft);changed(draft.mode==='photo'&&!draft.photo?'Choose a picture for this preset.':'Saved look ready. Apply to use it.');
 });
 const drop=button('Remove saved look',()=>{
  if(!saved.value)return;
  try{localStorage.setItem(presetKey(role),JSON.stringify(readAppearancePresets(role).filter(p=>p.id!==saved.value)));refreshSaved();message.textContent='Removed the saved look. Your current appearance is unchanged.'}
  catch{message.textContent='Could not remove the saved look.'}
 });
 function refreshSaved(id=''){const savedItems=readAppearancePresets(role);saved.replaceChildren(new Option('Choose a saved look',''));for(const p of savedItems)saved.append(new Option(p.name,p.id));saved.value=id;load.disabled=drop.disabled=!saved.value;}
 saved.onchange=()=>{load.disabled=drop.disabled=!saved.value};
 const presets=add(node('section',null,'scenery-section scenery-saved'),node('h3','My custom presets'),add(node('div',null,'stack'),field('Saved looks',saved),add(node('div',null,'scenery-actions'),load,drop),field('New preset name',presetName),save,node('p','Photo presets reuse your current local picture. Up to 12 looks are saved per profile.','muted')));
 const apply=button('Apply appearance',()=>{
  if(draft.mode==='photo'&&!draft.photo){message.textContent='Choose a picture before applying.';return;}
  try{localStorage.setItem(key(role),JSON.stringify(normalizeBackground(draft)));refresh();message.textContent='Appearance saved on this device.';onBack()}
  catch{message.textContent='Could not save this appearance. Try a smaller photo.'}
 });
 apply.classList.add('primary');
 const cancel=button('Cancel',()=>{draft=readBackground(role);changed('Restored your saved appearance.');onBack()});cancel.setAttribute('aria-label','Cancel changes');
 const reset=button('Loom original',()=>{draft=normalizeBackground({...DEFAULT_BACKGROUND,photo:draft.photo});changed('Original look ready. Apply to save.')});
 const actions=add(node('div',null,'scenery-actions scenery-apply'),cancel,apply);
 const defaultHint=node('p','Personalize the interface with or without a custom background.','scenery-help');
 const advanced=add(node('section',null,'scenery-section scenery-saved scenery-advanced'),node('h3','Fine-tune appearance'),defaultHint,add(node('div',null,'scenery-controls'),accentField,accentSwatch,finishField,opacityModeField,opacityValue.lab,distortionValue.lab,glassHelp,intensity,dLevel,sLevel,motionField,reset));
 const browse=button('Browse all',()=>{browseAll=!browseAll;updateBrowse();if(!browseAll)centerSelection()});browse.classList.add('scenery-browse');browse.setAttribute('aria-pressed','false');
 const library=add(node('section',null,'scenery-section scenery-wallpapers'),add(node('div',null,'scenery-library-heading'),node('h3','Backgrounds'),browse),categoryBar,gallery,photo);
 function updateBrowse(){if(!browseAll&&selectedCategory!=='All'){selectedCategory='All';for(const c of categoryButtons)c.setAttribute('aria-pressed',String(c.textContent==='All'));updateGallery(true)}gallery.dataset.layout=browseAll?'grid':'rail';categoryBar.hidden=!browseAll;browse.textContent=browseAll?'Compact view':'Browse all';browse.setAttribute('aria-pressed',String(browseAll));}
 function centerSelection(){if(browseAll)return;requestAnimationFrame(()=>{const tile=gallery.querySelector?.('[aria-pressed=true]');if(tile&&gallery.clientWidth){const left=gallery.scrollLeft+tile.getBoundingClientRect().left-gallery.getBoundingClientRect().left-(gallery.clientWidth-tile.clientWidth)/2;gallery.scrollTo?.({left:Math.max(0,left),behavior:reduced()?'auto':'smooth'})}})}
 const editor=node('section',null,'scenery-editor');editor.setAttribute('aria-label','Appearance studio');
 const done=button('Back',()=>{draft=readBackground(role);changed();onBack()});done.classList.add('scenery-close');done.setAttribute('aria-label','Back to settings');
 const heading=add(node('header',null,'scenery-editor-head'),add(node('div'),node('p','MAKE IT YOURS','eyebrow'),node('h1','Themes & skins')),done);
 const tabBar=node('div',null,'scenery-tab-bar');tabBar.setAttribute('aria-label','Studio sections');
 const outfits=node('section',null,'skin-library');
 outfits.setAttribute('aria-label','Ready-made skins');
 const skinButtons=skins.map(({name,prefs})=>{
  const choice=node('button',null,'skin-option');choice.type='button';
  const scene=SCENE_BY_ID[prefs.mode];
  const label=['auto','soft'].includes(prefs.finish)?'Glass':prefs.finish==='solid'?'Solid':'Outline';
  choice.append(skinArt(node,prefs.mode==='default'?normalizeBackground({mode:'paper-garden'}):prefs),node('strong',name),node('small',label));
  choice.style.background='linear-gradient(120deg,'+scene.colors.join(',')+')';
  choice.onclick=()=>{draft={...prefs,photo:draft.photo};changed(name+' ready to preview.');scroll.scrollTop=0;body.scrollTo?.({top:0,behavior:reduced()?'auto':'smooth'})};
  outfits.append(choice);return choice;
 });
 const sections=[['Skins',outfits],['Scenes',library],['Adjust',advanced],['Saved',presets]];
 const tabs=sections.map(([name,section])=>{const b=node('button',name,'scenery-tab');b.type='button';b.onclick=()=>setStudioTab(name);tabBar.append(b);return b});
 function setStudioTab(name){sections.forEach(([key,section],i)=>{section.hidden=key!==name;tabs[i].setAttribute('aria-pressed',String(key===name))});if(name==='Scenes')centerSelection()}
 const body=add(node('div',null,'scenery-editor-body'),add(node('section',null,'scenery-section scenery-feature'),previewHeading,frame,previewHint),tabBar,outfits,library,advanced,presets);
 setStudioTab('Skins');
 const peek=button('View preview',()=>{body.scrollTo?.({top:0,behavior:reduced()?'auto':'smooth'});queuePreview()});peek.classList.add('scenery-jump-preview');
 editor.append(heading,body,add(node('footer',null,'scenery-editor-footer'),add(node('div',null,'scenery-footer-status'),message,peek),actions));
 updateBrowse();
 function updateGallery(rebuild=false){
  if(!rebuild&&gallery.children.length){for(const item of gallery.children)item.setAttribute('aria-pressed',String(item.dataset.scene===draft.mode));return;}
  gallery.replaceChildren();
  for(const scene of SCENES.filter(s=>selectedCategory==='All'||selectedCategory===s.category)){
   const item=node('button',null,'scenery-option');item.type='button';item.dataset.scene=scene.id;item.setAttribute('aria-pressed',String(draft.mode===scene.id));
   item.setAttribute('aria-label',scene.name+': '+scene.description);
   const swatch=node('span',scene.kind.startsWith('ascii')?'·:#@✳':scene.kind==='garden'||scene.kind==='meadow'||scene.kind==='classic'?'❧ ✿ ❧':scene.kind==='pixel'?'▧ ░ ▨':scene.kind==='constellation'?'· ✧ ⋆':scene.kind==='photo'?'▣':scene.kind==='original'?'Loom':'~ ~','scenery-swatch');
   swatch.style.background='linear-gradient(135deg,'+scene.colors.join(',')+')';swatch.setAttribute('aria-hidden','true');
   if(scene.kind!=='photo'&&scene.kind!=='original'){
    const botanical=['garden','meadow','classic'].includes(scene.kind);const thumbnail=Object.assign(node('canvas'),{width:220,height:botanical?330:126});
    const ctx=thumbnail.getContext?.('2d');if(ctx){paintScene(ctx,thumbnail.width,thumbnail.height,normalizeBackground({mode:scene.id,density:3}),1);swatch.replaceChildren(thumbnail);}
   }
   item.append(swatch,add(node('span',null,'scenery-option-copy'),node('span',scene.name,'scenery-option-name'),node('span',scene.description,'scenery-option-desc')));
   item.onclick=()=>{if(draft.mode==='default'&&scene.id!=='default'){draft.strength=scene.kind.startsWith('ascii')?42:48;if(draft.distortion===0)draft.distortion=25;}draft.mode=scene.id;if(scene.id==='photo'&&!draft.photo)changed('Choose a picture to preview.');else changed('Preview ready. Apply to save.');centerSelection();};
   gallery.append(item);
  }
 }
 function changed(status='Preview ready. Apply to save.'){
  draft=normalizeBackground(draft);
  skinButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(matchesSkin(draft,skins[i]))));
  filter.value=draft.filter;accent.value=draft.accent;finish.value=draft.finish;motion.value=draft.motion;strength.value=draft.strength;density.value=draft.density;sensitivity.value=draft.sensitivity;glassMode.value=draft.opacity===null?'auto':'manual';distortion.value=draft.distortion;
  photo.hidden=draft.mode!=='photo';remove.hidden=!draft.photo;const active=draft.mode!=='default';
  intensity.hidden=motionField.hidden=!active;dLevel.hidden=sLevel.hidden=!active||draft.mode==='photo'||['dawn','lagoon'].includes(draft.mode);
  apply.disabled=draft.mode==='photo'&&!draft.photo;
  const drawPrefs=draft.mode==='photo'&&!draft.photo?{...draft,mode:'default'}:draft;
  previewDraw=surface(preview,drawPrefs);
  const current=draft;
  resolveAccent(draft,resolved=>{if(draft!==current)return;previewPalette(frame,resolved);previewPalette(accentSwatch,resolved);const cap=visibleSceneStrength(draft,document.documentElement.dataset.theme,resolved);const canvas=preview.querySelector?.('canvas');if(canvas)canvas.style.opacity=String(cap/100);intensityValue.output.textContent=draft.strength+'%'+(cap<draft.strength?' · clarity '+cap+'%':'');accentName.textContent=draft.accent==='preset'?'Matched: '+(ACCENTS[resolved]||'App theme'):ACCENTS[resolved];});
  const g=applyGlass(frame,draft);currentScene.textContent=lookName(draft);glassLabel.textContent=g.label;
  const glass=['auto','soft'].includes(draft.finish);
  opacityModeField.hidden=opacityValue.lab.hidden=distortionValue.lab.hidden=!glass;
  opacity.value=draft.opacity??(document.documentElement.dataset.theme==='dark'?g.dark:g.light);
  opacityValue.output.textContent=opacity.value+'%'+(draft.opacity===null?' · auto':'');
  distortionValue.output.textContent=draft.distortion+'%';opacity.disabled=draft.opacity===null;

  densityValue.output.textContent=String(draft.density);sensitivityValue.output.textContent=draft.sensitivity+'%';
  defaultHint.hidden=active;glassHelp.hidden=!glass;
  queuePreview();updateGallery();message.textContent=status;
 }
 function adjust(){Object.assign(draft,{filter:filter.value,accent:accent.value,finish:finish.value,motion:motion.value,strength:Number(strength.value),density:Number(density.value),sensitivity:Number(sensitivity.value),opacity:glassMode.value==='manual'?Number(opacity.value):null,distortion:Number(distortion.value)});changed()}

 filter.onchange=accent.onchange=finish.onchange=motion.onchange=glassMode.onchange=adjust;
 // Keep the same input elements focused while dragging a range; no page repaint.
 strength.oninput=density.oninput=sensitivity.oninput=opacity.oninput=distortion.oninput=adjust;
 refreshSaved();changed('Preview a look. Apply to keep it.');
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{if(!editor.isConnected){observer.disconnect();return}queuePreview()});observer.observe(frame);
 }
 centerSelection();
 return editor;
}
