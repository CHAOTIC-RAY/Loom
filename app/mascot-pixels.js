const bytes=640*640*4;
let pixelKernel;
export function wrapSpriteKernel(api){
 const input=new Uint8Array(api.memory.buffer,api.sprite_ptr(),bytes);
 const aux=new Uint8Array(api.memory.buffer,api.aux_ptr(),bytes);
 function use(data,fn){
  if(data.length!==bytes)return false;
  try{input.set(data);fn();data.set(input);return true}catch{return false}
 }
 return {
  lift(data,accent,seed){
   if(!accent||accent.length!==bytes||!seed)return false;
   return use(data,()=>{api.lift_accent(...seed);accent.set(aux)});
  },
  clear(data,marks){
   return use(data,()=>{api.remember_sprite();for(const mark of marks)api.clear_mark(...mark)});
  }
 };
}
export function getSpriteKernel(){
 if(!pixelKernel)pixelKernel=(async()=>{
  try{
   const response=await fetch(new URL('./assets/mascot-pixels-v1.wasm',import.meta.url));
   if(!response.ok)return null;
   const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
   return wrapSpriteKernel(instance.exports);
  }catch{return null}
 })();
 return pixelKernel;
}
