import {loomFirebaseConfig} from './loom-firebase-config.js';
const sdk='https://www.gstatic.com/firebasejs/13.4.0/';
export const googleDatesScope='https://www.googleapis.com/auth/calendar.app.created';
const timeoutMs=45*60_000;
let loading;
async function firebase(){
 return loading??=(Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]).then(([apps,api])=>{
  const app=apps.getApps().find(x=>x.name==='loom-partner-calendar')||apps.initializeApp(loomFirebaseConfig,'loom-partner-calendar');
  const auth=api.initializeAuth(app,{persistence:api.inMemoryPersistence,popupRedirectResolver:api.browserPopupRedirectResolver});
  return {api,auth};
 }).catch(error=>{loading=null;throw error}));
}
export function createWebCalendarGrant({load=firebase,clock=Date.now}={}){
 let session=null,prepared=null,attempt=0;
 function forget(){attempt++;session=null}
 return {
  async prepare(){if(!prepared)prepared=await load();return true},
  async authorize(){
   // Preload before the user clicks so signInWithPopup is called during the click.
   if(!prepared)throw Error('Google sign-in is still loading. Try again.');
   const i=++attempt,{api,auth}=prepared;
   const provider=new api.GoogleAuthProvider();
   provider.addScope(googleDatesScope);
   provider.setCustomParameters({prompt:'select_account'});
   session=null;
   const result=await api.signInWithPopup(auth,provider);
   try{
    const token=api.GoogleAuthProvider.credentialFromResult(result)?.accessToken;
    const uid=result?.user?.uid;
    if(i!==attempt||typeof token!=='string'||token.length<20||token.length>4096||/[\s\x00-\x1f]/.test(token)||typeof uid!=='string'||uid.length>160||!uid)throw Error('Google Calendar access was not granted.');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('loom-partner-calendar:'+uid));
    const account=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if(i!==attempt)throw Error('Google Calendar access was cancelled.');
    session={token,account,until:clock()+timeoutMs};
    return {account};
   }finally{
    // Keep only the scoped Calendar access token in memory. This is separate from Backup sign-in.
    try{await api.signOut(auth)}catch{}
   }
  },
  token(account){
   if(!session||session.account!==account||clock()>=session.until){session=null;return null}
   return session.token;
  },
  forget
 };
}