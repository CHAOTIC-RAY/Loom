import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {decodePartnerQrPixels,parsePartnerQr,partnerQrMatrix} from '../app/loom-partner-qr.js';

const source=readFileSync(new URL('../app/assets/food-scanners-v1/zxing.min.js',import.meta.url),'utf8');
const ctx={exports:{},module:{},TextEncoder,TextDecoder,Uint8ClampedArray,Uint8Array,Int32Array,BigInt,Map};
ctx.global=ctx;
ctx.self=ctx;
try{vm.runInNewContext(source,ctx);}catch(error){throw Error("Bundled QR engine failed to load: "+error.message);}
const zx=ctx.exports;
const fakeCode='loom1.'+'A'.repeat(22)+'.'+'A'.repeat(43);

function pixels(matrix,{rotate=false}={}){
 const width=matrix.getWidth(),height=matrix.getHeight();
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,v=(rotate?matrix.get(y,width-1-x):matrix.get(x,y))?0:255;
  rgba[i]=rgba[i+1]=rgba[i+2]=v;rgba[i+3]=255;
 }
 return {rgba,width,height};
}

test('QR invite validation only accepts the canonical existing code',()=>{
 assert.equal(parsePartnerQr(fakeCode),fakeCode);
 for(const bad of [undefined,{},null,'',fakeCode+'\\n',' '+fakeCode,
  'https://example.invalid/?invite='+fakeCode,
  'loom2.'+fakeCode.slice(6),fakeCode.slice(0,-1)+'B',fakeCode+'.'+('A'.repeat(43))]){
  assert.equal(parsePartnerQr(bad),null);
 }
 assert.throws(()=>partnerQrMatrix(zx,'fake'),/Invalid Loom partner code/);
});
test('vendor writer and decoder round-trip the exact invite with a white border, also rotated',()=>{
 const matrix=partnerQrMatrix(zx,fakeCode);
 assert.equal(matrix.getWidth(),256);
 assert.equal(matrix.getHeight(),256);
 for(let y=0;y<12;y++)for(let x=0;x<256;x++)assert.equal(matrix.get(x,y),false);
 for(const rotate of [false,true]){
  const {rgba,width,height}=pixels(matrix,{rotate});
  assert.equal(decodePartnerQrPixels(zx,rgba,width,height),fakeCode);
 }
});
test('reject other QR contents and non-QR images locally',()=>{
 const {rgba,width,height}=pixels(new zx.QRCodeWriter().encode('https://example.invalid/',zx.BarcodeFormat.QR_CODE,240,240,new Map()));
 assert.equal(decodePartnerQrPixels(zx,rgba,width,height),null);
 assert.equal(decodePartnerQrPixels(zx,new Uint8ClampedArray(240*240*4).fill(255),240,240),null);
 assert.equal(decodePartnerQrPixels(zx,new Uint8ClampedArray(4),240,240),null);
});
