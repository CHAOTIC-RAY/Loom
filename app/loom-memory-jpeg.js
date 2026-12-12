/** Accept only flattened camera/editor JPEGs, not original images with EXIF/geotags. */
export function flattenedMemoryJPEG(bytes,{stripCanvasProfile=false,maxBytes,maxDimension}={}){
 const n=bytes.length;
 if(n<16||n>maxBytes||bytes[0]!==255||bytes[1]!==216||bytes[n-2]!==255||bytes[n-1]!==217)return false;
 let sizeSeen=false,profile=null;
 const at=i=>bytes[i]*256+bytes[i+1];
 for(let i=2;i<n-3;){
  const start=i;
  if(bytes[i++]!==255)return false;
  while(i<n&&bytes[i]===255)i++;
  const marker=bytes[i++];
  if(i+2>=n)return false;
  const size=at(i),end=i+size;
  if(size<2||end>n-2)return false;
  if(marker===0xda){
   if(!sizeSeen||size<6||end>=n-2)return false;
   // Loom exports a single baseline scan. No app/comment segments after it.
   for(let j=end;j<n-1;j++){
    if(bytes[j]!==255)continue;
    const marker=bytes[++j];
    if(marker===217){
     if(j!==n-1)return false;
     if(!profile)return bytes;
     const clean=new Uint8Array(n-(profile.end-profile.start));
     clean.set(bytes.subarray(0,profile.start));clean.set(bytes.subarray(profile.end),profile.start);
     return clean;
    }
    if(marker!==0&&(marker<208||marker>215))return false;
   }
   return false;
  }
  if(marker===0xc0){
   if(size<11||sizeSeen||bytes[i+2]!==8)return false;
   const h=at(i+3),w=at(i+5),channels=bytes[i+7];
   if(!w||!h||w>maxDimension||h>maxDimension||![1,3].includes(channels)||size!==8+channels*3)return false;
   sizeSeen=true;
  }else if(marker===0xe2&&stripCanvasProfile&&!profile&&!sizeSeen&&size>=16&&size<=8192){
   // Some Chrome versions add the default canvas sRGB profile. Discard rather than relay it.
   if(String.fromCharCode(...bytes.subarray(i+2,i+14))!=='ICC_PROFILE\0'||bytes[i+14]!==1||bytes[i+15]!==1)return false;
   profile={start,end};
  }else if(marker===0xe0){
   // Tiny JFIF format header only, no embedded thumbnail.
   if(size!==16||bytes[i+2]!==74||bytes[i+3]!==70||bytes[i+4]!==73||bytes[i+5]!==70||bytes[i+6]!==0||bytes[i+14]!==0||bytes[i+15]!==0)return false;
  }else if(![0xc4,0xdb,0xdd].includes(marker))return false;
  i=end;
 }
 return false;
}
