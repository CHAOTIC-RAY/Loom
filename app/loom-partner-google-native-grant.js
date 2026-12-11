import {makeAndroidCalendarPort} from './loom-google-calendar-native.js';
const maxAge=40*60_000;
export function makeNativeCalendarGrant(port=makeAndroidCalendarPort(),clock=Date.now){
 if(!port)return null;
 let session=null,epoch=0,closed=false;
 function forget(){epoch++;session=null;return port.disconnect()}
 return {
  canSwitch:false,
  async prepare(){if(closed)throw Error('Calendar settings are closed.');return true;},
  async authorize(){
   if(closed)throw Error('Calendar settings are closed.');
   const issued=++epoch;
   const result=await port.authorize(true);
   if(issued!==epoch||closed||result.status!==200)throw Error('Google Calendar was not connected.');
   const key=result.data?.accountKey;
   const account=/^[0-9a-f]{64}$/.test(key||'')?key:'android-calendar-current-device';
   // This random receipt keeps JS requests pinned to a native session; it is not an OAuth token.
   session={account,receipt:crypto.randomUUID(),until:clock()+maxAge};
   return {account};
  },
  token(account){return session&&session.account===account&&clock()<session.until?session.receipt:null;},
  request:options=>port.request(options),
  forget,
  dispose(){closed=true;void forget().finally(()=>port.close());}
 };
}