import {parseNutritionLabel} from '../app/loom-nutrition-model.js';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39651, debug=39652;
const url='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-food-scans-'));
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
 '--disable-features=OptimizationGuideModelDownloading,AutofillServerCommunication',
 '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let socket;
try{
 let tab;
 for(let n=0;n<120&&!tab;n++){
  try{const up=await fetch(url);if(up.ok)tab=(await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(x=>x.type==='page');}catch{}
  if(!tab)await delay(100);
 }
 assert.ok(tab,'Browser started');
 socket=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let seq=0;const waiters=new Map(),remote=[];
 socket.onmessage=e=>{
  const data=JSON.parse(e.data);
  if(data.method==='Network.requestWillBeSent'&&data.params.request.url.startsWith('http')&&!data.params.request.url.startsWith(url))
   remote.push(data.params.request.url);
  const waiter=waiters.get(data.id);if(!waiter)return;
  waiters.delete(data.id);data.error?waiter.reject(new Error(data.error.message)):waiter.resolve(data.result);
 };
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;waiters.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 await send('Page.enable');await send('Network.enable');
 await send('Page.navigate',{url});
 for(let n=0;n<60;n++){
  const r=await send('Runtime.evaluate',{expression:'location.origin',returnByValue:true});
  if(r.result?.value===new URL(url).origin)break;
  await delay(100);
 }
 const testPhoto=process.env.LOOM_TEST_NUTRITION_PHOTO?await readFile(process.env.LOOM_TEST_NUTRITION_PHOTO):null;
 if(testPhoto&&testPhoto.length>14*1024*1024)throw new Error('Selected fixture exceeds the scanner limit');
 const evaluate=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:'('+async function(userPhoto){
  // Force the locally bundled decoder rather than letting Chrome supply one.
  Object.defineProperty(globalThis,'BarcodeDetector',{value:undefined,configurable:true});
  const {scanBarcode,scanNutritionLabel}=await import('/loom-food-scans.js');
  const toImage=c=>new Promise(resolve=>c.toBlob(resolve,'image/png'));
  const label=document.createElement('canvas');label.width=1080;label.height=395;
  const ctx=label.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1080,395);
  ctx.fillStyle='black';ctx.font='bold 58px Arial';ctx.fillText('Nutrition Facts',27,66);
  ctx.font='43px Arial';
  ['Serving size 50 g','Calories 185','Total Carbohydrate 21 g','Protein 6 g','Total Fat 8 g'].forEach((row,i)=>ctx.fillText(row,32,125+i*57));
  // EAN-13 reference pattern for synthetic test barcode 5901234123457.
  const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const odd=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const parity='LGGLLG',digits='5901234123457';
  const right=left.map(row=>[...row].map(v=>v==='0'?'1':'0').join(''));
  const bars='101'+[...digits.slice(1,7)].map((v,i)=>(parity[i]==='L'?left:odd)[Number(v)]).join('')+'01010'+[...digits.slice(7)].map(v=>right[Number(v)]).join('')+'101';
  const barcode=document.createElement('canvas');barcode.width=570;barcode.height=200;
  const b=barcode.getContext('2d');b.fillStyle='white';b.fillRect(0,0,570,200);b.fillStyle='black';
  [...bars].forEach((v,i)=>{if(v==='1')b.fillRect(47+5*i,12,5,175);});
  const code=await scanBarcode(await toImage(barcode));
  let rejected=false;try{await scanBarcode(new Blob(['not an image'],{type:'text/plain'}));}catch{rejected=true;}
  const text=await scanNutritionLabel(await toImage(label));
  const raw=userPhoto?await scanNutritionLabel(new Blob([Uint8Array.from(atob(userPhoto),x=>x.charCodeAt(0))],{type:'image/jpeg'})):null;
  return {code,text,rejected,raw};
 }+')('+JSON.stringify(testPhoto?.toString('base64')??null)+')'});
 if(evaluate.exceptionDetails)throw Error(evaluate.exceptionDetails.exception?.description||evaluate.exceptionDetails.text);
 const {code,text,rejected,raw}=evaluate.result.value;
 if(raw!==null)console.log('Parsed from supplied label: '+JSON.stringify(parseNutritionLabel(raw)));
 assert.equal(code,'5901234123457');
 assert.equal(rejected,true);
 for(const segment of ['Serving size 50 g','Calories 185','Carbohydrate 21 g','Protein 6 g','Fat 8 g'])assert.ok(text.includes(segment),text);
 assert.deepEqual(remote.filter(u=>/(tesseract|traineddata|zxing)/i.test(u)),[]);
 console.log('Loom camera adapter: bundled ZXing decodes a real EAN-13 image, on-device Tesseract reads a real label, and both use only local assets.');
}finally{socket?.close();chrome.kill();server.kill();}
