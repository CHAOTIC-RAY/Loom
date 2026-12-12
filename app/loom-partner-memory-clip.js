// Clip envelope is built and opened on device. No microphone/file import.
export const clipMaxBytes=256*1024,clipPosterMaxBytes=48*1024,clipMaxDurationMs=5000;
const HEADER=10, minDuration=250;
export const clipCipherMaxChars=Math.ceil((clipMaxBytes+clipPosterMaxBytes+HEADER+16)*4/3);
export const clipResponseLimit=clipCipherMaxChars+512;
// Require a single small VP8 video track, no audio or extra track data.
const ids={ebml:0x1a45dfa3,doctype:0x4282,segment:0x18538067,tracks:0x1654ae6b,track:0xae,
 trackType:0x83,codec:0x86,video:0xe0,width:0xb0,height:0xba,cluster:0x1f43b675};
function elements(bytes,start,end,allowUnknown){
 let result=[],count=0;
 function vint(offset,size){
  let mask=0x80,width=1;
  while(width<=8&&!(bytes[offset]&mask)){width++;mask>>=1}
  if(width>(size?8:4)||offset+width>end)throw Error();
  let value=size?bytes[offset]& (mask-1):bytes[offset], all=size&&value===mask-1;
  for(let i=1;i<width;i++){const next=bytes[offset+i];value=value*256+next;all=all&&next===255;}
  if(!all&&!Number.isSafeInteger(value))throw Error();
  return {value,width,all};
 }
 while(start<end){
  if(++count>256)throw Error();
  const id=vint(start,false),size=vint(start+id.width,true);
  const body=start+id.width+size.width;
  if(size.all&&!allowUnknown.includes(id.value))throw Error();
  const next=size.all?end:body+size.value;
  if(next>end)throw Error();
  result.push({id:id.value,start:body,end:next});start=next;
 }
 return result;
}
function videoSize(bytes){
 const items=elements(bytes,0,bytes.length,[ids.segment]);
 const only=(rows,id)=>{const found=rows.filter(x=>x.id===id);if(found.length!==1)throw Error();return found[0];};
 const children=(x,no=[])=>elements(bytes,x.start,x.end,no);
 const str=x=>String.fromCharCode(...bytes.subarray(x.start,Math.min(x.end,x.start+20)));
 const smallNumber=x=>{
  if(x.end-x.start<1||x.end-x.start>2)throw Error();
  let n=0;for(let i=x.start;i<x.end;i++)n=n*256+bytes[i];return n;
 };
 if(items.length!==2||str(only(children(only(items,ids.ebml)),ids.doctype))!=='webm')throw Error();
 const segment=children(only(items,ids.segment),[ids.cluster]);
 const tracks=children(only(segment,ids.tracks));
 const track=children(only(tracks,ids.track));
 const video=children(only(track,ids.video));
 if(str(only(track,ids.codec))!=='V_VP8'||smallNumber(only(track,ids.trackType))!==1||!segment.some(x=>x.id===ids.cluster))throw Error();
 const width=smallNumber(only(video,ids.width)),height=smallNumber(only(video,ids.height));
 if(width<2||height<2||width>480||height>480)throw Error();
 return {width,height};
}
export async function validateMemoryClip({clip,blob,durationMs}={}){
 if(!(clip instanceof Blob)||clip.type!=='video/webm'||clip.size<32||clip.size>clipMaxBytes||
    !(blob instanceof Blob)||blob.type!=='image/jpeg'||blob.size<16||blob.size>clipPosterMaxBytes||
    !Number.isSafeInteger(durationMs)||durationMs<minDuration||durationMs>clipMaxDurationMs)
  throw Error('Hold a little longer to record a silent clip, up to 5 seconds.');
 const [clipBytes,head,tail]=await Promise.all([clip.arrayBuffer(),blob.slice(0,3).arrayBuffer(),blob.slice(-2).arrayBuffer()]);
 try{
  if(new Uint8Array(head).join(',')!=='255,216,255'||new Uint8Array(tail).join(',')!=='255,217')throw Error();
  const {width,height}=videoSize(new Uint8Array(clipBytes));
  return {kind:'clip',clip,blob,durationMs,width,height};
 }catch{throw Error('This device could not open that silent clip. Try again.')}
}
export async function packMemoryClip(item,cleanPoster){
 const {clip,blob,durationMs}=await validateMemoryClip(item);
 const poster=await cleanPoster(blob);
 const header=new ArrayBuffer(HEADER),view=new DataView(header);
 view.setUint16(0,durationMs);view.setUint32(2,poster.byteLength);view.setUint32(6,clip.size);
 return new Blob([header,poster,clip]).arrayBuffer();
}
export async function unpackMemoryClip(plaintext,cleanPoster){
 const view=new DataView(plaintext);
 if(view.byteLength<HEADER)throw Error();
 const durationMs=view.getUint16(0),length=view.getUint32(2),clipSize=view.getUint32(6);
 const start=HEADER+length;
 if(length>clipPosterMaxBytes||clipSize>clipMaxBytes||start+clipSize!==view.byteLength)throw Error();
 const poster=await cleanPoster(new Blob([plaintext.slice(HEADER,start)],{type:'image/jpeg'}));
 const clip=new Blob([plaintext.slice(start)],{type:'video/webm'});
 return validateMemoryClip({durationMs,blob:new Blob([poster],{type:'image/jpeg'}),clip});
}
