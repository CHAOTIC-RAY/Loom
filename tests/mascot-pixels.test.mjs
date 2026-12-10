import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {liftPlushAccent,clearPlushMarks} from '../app/mascot.js';
import {wrapSpriteKernel} from '../app/mascot-pixels.js';
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../app/assets/mascot-pixels-v1.wasm',import.meta.url)));
const fast=wrapSpriteKernel(instance.exports);
const width=640,height=640;
const pixels=new Uint8ClampedArray(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=(y*width+x)*4;
 pixels.set([x%256,y%256,(x+y)%256,(x>460&&x<599&&y>60&&y<230||x>100&&x<475&&y>260&&y<530)?255:0],i);
}
const seed=[555,111],marks=[[244,358,281,414],[375,358,412,414],[305,412,351,447]];
function prepare(kernel,source){
 const data=source.slice(),accent=new Uint8ClampedArray(pixels.length);
 if(kernel){assert.ok(kernel.lift(data,accent,seed));assert.ok(kernel.clear(data,marks))}
 else{liftPlushAccent({width,height,data},{data:accent},seed);clearPlushMarks({width,height,data},marks)}
 return {data,accent};
}
const a=prepare(null,pixels),b=prepare(fast,pixels);
assert.deepEqual(b.accent,a.accent);assert.deepEqual(b.data,a.data);
for(let i=0;i<4;i++){prepare(null,pixels);prepare(fast,pixels);}
const elapsed=k=>{const t=performance.now();for(let i=0;i<30;i++)prepare(k,pixels);return performance.now()-t};
console.log({jsMilliseconds:Math.round(elapsed(null)),rustMilliseconds:Math.round(elapsed(fast)),cases:30,byteExact:true});

