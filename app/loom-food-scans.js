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
const ocrRows=[
 /\bserving size\b.*(?:\d\s*(?:g|ml)\b|\d\s*\/\s*\d)/i,
 /\bcalories\b\D{0,16}\d/i,
 /\b(?:total\s+)?fat\b\W*\d/i,
 /\b(?:total\s+)?carbohydrates?\b\W*\d/i,
 /\bprotein\b\W*\d/i,
 /\b(?:dietary\s+)?fib(?:re|er)\b\W*\d/i,
 /\b(?:total\s+)?sugars?\b\W*\d/i,
 /\bsodium\b\W*\d/i
];
function labelLines(text,rank){
 return text.split(/\r?\n/).find(line=>ocrRows[rank].test(line)&&
  (rank!==2||!/\b(?:saturated|trans)\s+fat\b/i.test(line))&&
  (rank!==6||!/\badded\s+sugars?\b/i.test(line)));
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
 let canvas,enhanced,focused,worker,timeout,expired=false;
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
   await worker.setParameters({tessedit_pageseg_mode:'6',user_defined_dpi:'180',preserve_interword_spaces:'1'});
   const {data}=await worker.recognize(enhanced);
   // Never turn OCR into stored nutrition values here. This is review text.
   const first=String(data.text||'').slice(0,12000).trim();
   if(canvas.width<200||canvas.height<220||ocrRows.slice(0,5).every((_,i)=>labelLines(first,i)))return first;
   focused=focusCanvas(canvas);
   if(!focused)return first;
   try{
    const second=String((await worker.recognize(focused)).data.text||'').slice(0,12000).trim();
    const seen=new Set(first.split(/\r?\n/).map(line=>line.trim().replace(/\s+/g,' ')));
    const additional=line=>line&&!seen.has(line.trim().replace(/\s+/g,' '));
    const extra=ocrRows.map((_,i)=>labelLines(second,i)).filter(additional);
    const basis=second.split(/\r?\n/).find(line=>/\bamount per serving\b/i.test(line));
    // A second reading can conflict with the first. Keep both readings so
    // the review UI can leave a disputed value blank instead of guessing.
    return [first,...new Set([additional(basis)?basis:null,...extra])].filter(Boolean).join('\n').slice(0,12000);

   }catch{return first;}
  })();
  return await Promise.race([work,new Promise((_,reject)=>{timeout=setTimeout(()=>{
   expired=true;reject(new Error('The label is hard to read. Try a closer photo or type the numbers.'));
  },55000);})]);
 }finally{
  clearTimeout(timeout);if(worker)await worker.terminate().catch(()=>{});
  if(canvas){canvas.width=1;canvas.height=1;}if(enhanced&&enhanced!==canvas){enhanced.width=1;enhanced.height=1;}if(focused){focused.width=1;focused.height=1;}ocrBusy=false;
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
