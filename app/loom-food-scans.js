// Optional scanners: images are decoded on the device and are never sent to an API.
const vendor=new URL('./assets/food-scanners-v1/',import.meta.url);
const scanFormats=['ean_13','ean_8','upc_a','upc_e','itf','code_128'];
const maxFile=14*1024*1024;
const maxPixels=80_000_000;
const scriptLoads=new Map();

function scriptApi(name,path){
 if(globalThis[name])return Promise.resolve(globalThis[name]);
 if(scriptLoads.has(name))return scriptLoads.get(name);
 const pending=new Promise((resolve,reject)=>{
  const node=document.createElement('script');
  const finish=error=>{clearTimeout(timeout);node.remove();error?reject(error):resolve(globalThis[name]);};
  const missing=()=>new Error('The scanner is not loaded yet. Connect once to load it, or enter the details manually.');
  const timeout=setTimeout(()=>finish(missing()),20000);
  node.onload=()=>finish(globalThis[name]?null:missing());
  node.onerror=()=>finish(missing());
  node.src=new URL(path,vendor).href;
  document.head.append(node);
 });
 scriptLoads.set(name,pending);
 pending.catch(()=>{if(scriptLoads.get(name)===pending)scriptLoads.delete(name);});
 return pending;
}

export const loadZxing=()=>scriptApi('ZXing','zxing.min.js');
export const scanImageCanvas=(input,maxEdge)=>imageCanvas(input,maxEdge);

async function imageCanvas(input,maxEdge){
 let bitmap=null,img,release=()=>{};
 try{
  if(input instanceof Blob){
   if(!input.size||input.size>maxFile||!/^(?:image\/(?:jpe?g|png|webp|avif|heic|heif)|)$/i.test(input.type))throw new Error('Choose a JPG, PNG, WebP, AVIF, or HEIF image under 14 MB.');
   if(typeof createImageBitmap==='function'){
    try{bitmap=await createImageBitmap(input,{imageOrientation:'from-image'});}catch{}
   }
   if(bitmap)img=bitmap;
   else{
    const url=URL.createObjectURL(input);release=()=>URL.revokeObjectURL(url);
    img=new Image();img.src=url;await img.decode();
   }
  }else if(typeof HTMLVideoElement!=='undefined'&&input instanceof HTMLVideoElement)img=input;
  else throw new Error('Choose a label photo or use the scanner camera.');
  const width=img.videoWidth||img.naturalWidth||img.width;
  const height=img.videoHeight||img.naturalHeight||img.height;
  if(!width||!height||width*height>maxPixels)throw new Error('The image could not be read. Try a smaller, sharper photo.');
  const ratio=Math.min(1,maxEdge/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('Image processing is not supported on this device.');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas;
 }finally{bitmap?.close();release();}
}

let detectorPromise;
function barcodeDetector(){
 if(!globalThis.BarcodeDetector)return Promise.resolve(null);
 return detectorPromise??=(async()=>{
  try{
   const supported=await globalThis.BarcodeDetector.getSupportedFormats();
   const formats=scanFormats.filter(format=>supported.includes(format));
   return formats.length?new globalThis.BarcodeDetector({formats}):null;
  }catch{return null;}
 })();
}
const barcodeValid=value=>typeof value==='string'&&/^(?:\d{8}|\d{12,14})$/.test(value);

export async function scanBarcode(input){
 const video=typeof HTMLVideoElement!=='undefined'&&input instanceof HTMLVideoElement;
 if(video&&input.readyState<2)return null;
 let canvas;
 try{
  const detector=await barcodeDetector();
  if(detector){
   try{
    if(!video)canvas=await imageCanvas(input,1900);
    const codes=await detector.detect(video?input:canvas);
    const code=codes.find(x=>barcodeValid(x.rawValue));
    if(code)return code.rawValue;
    // Live native detection should not also run a second decoder each frame.
    if(video)return null;
   }catch(error){if(!video&&!canvas)throw error;}
  }
  canvas??=await imageCanvas(input,video?920:1900);
  const zx=await scriptApi('ZXing','zxing.min.js');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
    const grayscale=new Uint8ClampedArray(data.length/4);
  for(let i=0,p=0;i<data.length;i+=4,p++)grayscale[p]=(data[i]+2*data[i+1]+data[i+2])>>2;
  const source=new zx.RGBLuminanceSource(grayscale,canvas.width,canvas.height);
  const hints=new Map([
   [zx.DecodeHintType.POSSIBLE_FORMATS,[zx.BarcodeFormat.EAN_13,zx.BarcodeFormat.EAN_8,zx.BarcodeFormat.UPC_A,zx.BarcodeFormat.UPC_E,zx.BarcodeFormat.ITF,zx.BarcodeFormat.CODE_128]],
   [zx.DecodeHintType.TRY_HARDER,true]
  ]);
  const bitmap=new zx.BinaryBitmap(new zx.HybridBinarizer(source));
  try{
   const value=new zx.MultiFormatReader().decode(bitmap,hints).getText();
   return barcodeValid(value)?value:null;
  }catch(error){
   if(error instanceof zx.NotFoundException||error instanceof zx.ChecksumException||error instanceof zx.FormatException)return null;
   throw error;
  }
 }finally{if(canvas){canvas.width=1;canvas.height=1;}}
}

// When a phone photo includes background clutter, a magnified center pass can
// recover individual lines. Keep original OCR and preserve any differing readings,
// preserving all digits and units exactly as recognized.

const gramValue='\\d+(?:[.,]\\d+)?\\s*g\\b';
const milligramValue='\\d+(?:[.,]\\d+)?\\s*mg\\b';
const nutrientLine=(name,value)=>new RegExp('^\\W*(?:'+name+')\\b\\W*'+value,'i');
const ocrRows=[
 /^\W*serving size\b.*(?:\d\s*(?:g|ml)\b)/i,
 /^\W*calories\b\D{0,16}\d/i,
 nutrientLine('(?:total\\s+)?fat',gramValue),
 nutrientLine('(?:total\\s+)?carbohydrates?',gramValue),
 nutrientLine('protein',gramValue),
 nutrientLine('(?:dietary\\s+)?fib(?:re|er)',gramValue),
 nutrientLine('(?:total\\s+)?sugars?',gramValue),
 nutrientLine('sodium',milligramValue),
 nutrientLine('saturated\\s+fat',gramValue),
 nutrientLine('cholesterol',milligramValue)
];
const amountPerServing=/^\W*amount per serving\b/i;
const nutritionLine=line=>amountPerServing.test(line)||ocrRows.some(pattern=>pattern.test(line));
const recognizedText=data=>String(data.text||'').slice(0,12000).trim();
function appendReadings(first,extra){
 const normalized=line=>line.trim().replace(/\s+/g,' ');
 const seen=new Set(first.split(/\r?\n/).map(normalized));
 const next=extra.split(/\r?\n/).filter(line=>{
  if(!nutritionLine(line)||seen.has(normalized(line)))return false;
  seen.add(normalized(line));return true;
 });
 return [first,...next].filter(Boolean).join('\n').slice(0,12000);
}
function isolatePaper(original){
 const {width:w,height:h}=original;
 const source=original.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 // Look for a neutral, light panel in the middle of the shot. A conservative crop
 // falls back to the ordinary full-frame passes when there is no clear paper edge.
 const columns=new Uint32Array(w);
 for(let x=Math.round(w*.12);x<w*.88;x++){
  for(let y=Math.round(h*.11);y<h*.89;y++){
   const i=(y*w+x)*4;
   const r=source[i],g=source[i+1],b=source[i+2];
   if(Math.max(r,g,b)-Math.min(r,g,b)<47&&r+2*g+b>570)columns[x]++;
  }
 }
 const center=Math.floor(w/2),density=h*.35;
 if(columns[center]<density)return null;
 let left=center,right=center;
 while(left>0&&columns[left]>=density)left--;
 while(right<w-1&&columns[right]>=density)right++;
 const width=right-left;
 if(width<w*.17||width>w*.72)return null;
 left=Math.max(0,left-Math.round(width*.10));
 right=Math.min(w,right+Math.round(width*.045));
 const top=Math.floor(h*.045),bottom=Math.ceil(h*.92);
 const dw=right-left,dh=bottom-top,scale=Math.min(3,1850/Math.max(dw,dh));
 const crop=document.createElement('canvas');
 crop.width=Math.round(dw*scale);crop.height=Math.round(dh*scale);
 const ctx=crop.getContext('2d');
 ctx.imageSmoothingQuality='high';ctx.drawImage(original,left,top,dw,dh,0,0,crop.width,crop.height);
 return crop;
}

// Read separated amount glyphs only on rows whose label OCR actually found. An
// amount is still only a candidate if OCR returns an explicit unit, and conflicting
// valid reads are kept for the review parser to flag rather than taking an average.
async function rereadQuantities(worker,paper,blocks,reading,hasTime){
 const fields=[
  {name:'Protein',unit:'g',mayRead:/^\d+(?:[.,]\d+)?g$/i},
  {name:'Cholesterol',unit:'mg',mayRead:/^\d+(?:[.,]\d+)?mg$/i}
 ];
 const lines=(blocks||[]).flatMap(b=>b.paragraphs).flatMap(p=>p.lines);
 const results=[];
 await worker.setParameters({tessedit_pageseg_mode:'7'});
 for(const field of fields){
  if(!hasTime())continue;
  if(reading.split(/\r?\n/).some(line=>nutrientLine(field.name,field.unit==='g'?gramValue:milligramValue).test(line)))continue;
  const row=lines.find(line=>line.words?.[0]?.text.toLowerCase()===field.name.toLowerCase()&&/^[0-9Oo]/.test(line.words?.[1]?.text||''));
  if(!row)continue;
  const {x0,y0,x1,y1}=row.words[1].bbox;
  const left=Math.max(0,x0-4),top=Math.max(0,y0-3),w=Math.min(paper.width,x1+4)-left,h=Math.min(paper.height,y1+3)-top;
  if(w<6||h<6||w>paper.width*.55||h>paper.height*.15)continue;
  await worker.setParameters({tessedit_char_whitelist:'0123456789.,'+field.unit});
  for(const scale of [.8,1.2,1.7]){
   if(!hasTime())break;
   const glyph=document.createElement('canvas');
   glyph.width=Math.max(100,Math.ceil(w*scale)+22);
   glyph.height=Math.max(110,Math.ceil(h*scale)+24);
   try{
    const ctx=glyph.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,glyph.width,glyph.height);
    ctx.drawImage(paper,left,top,w,h,10,12,w*scale,h*scale);
    const value=recognizedText((await worker.recognize(glyph)).data).replace(/\s+/g,'');
    if(field.mayRead.test(value))results.push(field.name+' '+value);
   }finally{glyph.width=1;glyph.height=1;}
  }
 }
 return results.join('\n');
}

function enhanceLabel(input){
 const canvas=document.createElement('canvas');
 canvas.width=input.width;canvas.height=input.height;
 const ctx=canvas.getContext('2d');
 if(!ctx)return input;
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
 if('filter' in ctx)ctx.filter='grayscale(100%) contrast(115%)';
 ctx.drawImage(input,0,0);
 return canvas;
}
function focusCanvas(original){
 const cx=Math.floor(original.width*.22),cy=Math.floor(original.height*.07);
 const w=Math.max(1,Math.floor(original.width*.59)),h=Math.max(1,Math.floor(original.height*.85));
 const scale=Math.max(1,Math.min(3,2300/Math.max(w,h)));
 const focused=document.createElement('canvas');
 focused.width=Math.round(w*scale);focused.height=Math.round(h*scale);
 const c=focused.getContext('2d');
 if(!c)return null;
 c.imageSmoothingQuality='high';
 c.drawImage(original,cx,cy,w,h,0,0,focused.width,focused.height);
 const enhanced=enhanceLabel(focused);if(enhanced!==focused){focused.width=1;focused.height=1;}return enhanced;
}

let ocrBusy=false;
export async function scanNutritionLabel(file){
 if(ocrBusy)throw new Error('A label is already being read.');
 ocrBusy=true;
 let canvas,enhanced,focused,paper,worker,timeout,expired=false,latest='';
 try{
  canvas=await imageCanvas(file,2500);enhanced=enhanceLabel(canvas);
  const api=await scriptApi('Tesseract','tesseract.min.js');
  const work=(async()=>{
   worker=await new Promise((resolve,reject)=>api.createWorker('eng',1,{
    workerPath:new URL('worker.min.js',vendor).href,
    corePath:new URL('tesseract-core-lstm.wasm.js',vendor).href,
    langPath:vendor.href,gzip:false,workerBlobURL:false,cacheMethod:'none',
    errorHandler(){reject(new Error('Could not read this label. Try a sharper photo.'));}
   }).then(resolve,reject));
   if(expired){await worker.terminate();return '';}

   const started=Date.now();
   const hasTime=()=>!expired&&Date.now()-started<36000;
   await worker.setParameters({tessedit_pageseg_mode:'6',user_defined_dpi:'180',preserve_interword_spaces:'1'});
   // Never turn OCR into stored nutrition values here. This is review text.
   latest=recognizedText((await worker.recognize(enhanced)).data);
   if(canvas.width<200||canvas.height<220||ocrRows.slice(0,5).every(pattern=>latest.split(/\r?\n/).some(line=>pattern.test(line))))return latest;
   try{
    focused=focusCanvas(canvas);
    if(focused&&hasTime())latest=appendReadings(latest,recognizedText((await worker.recognize(focused)).data));
    if(hasTime())paper=isolatePaper(canvas);
    if(!paper||!hasTime())return latest;
    const panel=(await worker.recognize(paper,{}, {text:true,blocks:true})).data;
    latest=appendReadings(latest,recognizedText(panel));
    if(hasTime()){
     await worker.setParameters({tessedit_pageseg_mode:'11'});
     latest=appendReadings(latest,recognizedText((await worker.recognize(paper)).data));
    }
    if(hasTime())latest=appendReadings(latest,await rereadQuantities(worker,paper,panel.blocks,latest,hasTime));
   }catch{/* Return good earlier reads if optional refinement fails. */}
   return latest;

  })();
  return await Promise.race([work,new Promise((resolve,reject)=>{timeout=setTimeout(()=>{
   expired=true;if(latest)resolve(latest);else reject(new Error('The label is hard to read. Try a closer photo or type the numbers.'));
  },55000);})]);
 }finally{
  clearTimeout(timeout);if(worker)await worker.terminate().catch(()=>{});
  if(canvas){canvas.width=1;canvas.height=1;}if(enhanced&&enhanced!==canvas){enhanced.width=1;enhanced.height=1;}if(focused){focused.width=1;focused.height=1;}if(paper){paper.width=1;paper.height=1;}ocrBusy=false;
 }
}

let nativePending=null;
let scanSequence=0;
if(typeof window!=='undefined'){
 window.loomFoodScanStart=id=>{
  if(nativePending?.id===id)nativePending.parts=[];
 };
 window.loomFoodScanChunk=(id,part)=>{
  if(nativePending?.id!==id||!nativePending.parts||typeof part!=='string'||part.length>32768)return;
  nativePending.size+=part.length;
  if(nativePending.size>9*1024*1024){nativePending.finish(null,new Error('The scan image is too large.'));return;}
  try{nativePending.parts.push(Uint8Array.from(atob(part),code=>code.charCodeAt(0)));}catch{nativePending.finish(null,new Error('Could not read that image.'));}
 };
 window.loomFoodScanEnd=(id,error)=>{
  if(nativePending?.id!==id)return;
  const p=nativePending;
  p.finish(p.parts?.length?new Blob(p.parts,{type:'image/jpeg'}):null,error?new Error(String(error)):null);
 };
}

// Browser callers use a standard image input. Android's bridge keeps file/content URL
// access off inside the WebView; the native picker hands only a bounded image back.
export function pickFoodScanImage(source='photo'){
 if(!['photo','camera'].includes(source)||typeof globalThis.LoomAndroid?.pickFoodScanImage!=='function')
  return Promise.reject(new Error('Use the device photo picker or type the numbers manually.'));
 if(nativePending)return Promise.reject(new Error('A photo picker is already open.'));
 const id='food-'+(++scanSequence);
 return new Promise((resolve,reject)=>{
  const finish=(image,error)=>{
   if(nativePending?.id!==id)return;
   clearTimeout(nativePending.timeout);nativePending=null;
   error?reject(error):resolve(image);
  };
  const timeout=setTimeout(()=>finish(null,new Error('The photo picker timed out.')),180000);
  nativePending={id,finish,timeout,size:0,parts:null};
  try{if(globalThis.LoomAndroid.pickFoodScanImage(id,source)!==true)finish(null,new Error('Could not open the photo picker.'));}
  catch{finish(null,new Error('Could not open the photo picker.'));}
 });
}
