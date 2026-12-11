// Tokens never cross this bridge. Only bounded app-owned Calendar actions do.
export function makeAndroidCalendarPort(port=globalThis.LoomCalendarNative){
 if(typeof port?.postMessage!=='function')return null;
 const pending=new Map();
 let next=0,closed=false;
 function message(event){
  let result;try{result=JSON.parse(event?.data)}catch{return}
  const job=pending.get(result?.id);
  if(!job||!Number.isInteger(result.status)||result.status<100||result.status>599)return;
  pending.delete(result.id);clearTimeout(job.timer);
  job.resolve({status:result.status,data:result.data??null});
 }
 const listener=typeof port.addEventListener==='function';
 if(listener)port.addEventListener('message',message);
 else port.onmessage=message;
 function call(op,values={},timeout=22000){
  if(closed)return Promise.resolve({status:503,data:null});
  return new Promise(resolve=>{
   const id='calendar-'+(++next);
   const timer=setTimeout(()=>{pending.delete(id);resolve({status:504,data:null});},timeout);
   pending.set(id,{resolve,timer});
   try{port.postMessage(JSON.stringify({op,id,...values}));}
   catch{pending.delete(id);clearTimeout(timer);resolve({status:503,data:null});}
  });
 }
 return {
  authorize:(interactive=false)=>call('authorize',{interactive:interactive===true},interactive?180000:25000),
  request:({method,path,query,body,etag}={})=>call('request',{method,path,query,body,etag}),
  disconnect:()=>call('disconnect'),
  close(){
   closed=true;
   if(listener)port.removeEventListener?.('message',message);
   else if(port.onmessage===message)port.onmessage=null;
   for(const item of pending.values()){clearTimeout(item.timer);item.resolve({status:503,data:null});}
   pending.clear();
  }
 };
}
