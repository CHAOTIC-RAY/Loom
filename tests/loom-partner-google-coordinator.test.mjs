import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebCalendarGrant,googleDatesScope} from '../app/loom-partner-google-auth.js';
import {createGoogleDateCoordinator} from '../app/loom-partner-google-coordinator.js';
const alpha='0123456789abcdefghijklmnopqrstuvwxyz';
const TOKEN='fake-fixture-calendar-token-12345678900';
const plan={id:'abababab-abab-4bab-8bab-abababababab',title:'Dinner',day:'2027-01-12',kind:'date',repeat:'none',note:'private'};
const date=()=> '2027-01-01';
function storage(){
 const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),m};
}
test('web Google consent requests one separate calendar scope and keeps the access token in memory only',async()=>{
 const calls=[];let now=1000;
 class Provider {
  static credentialFromResult(){return {accessToken:TOKEN}}
  addScope(v){calls.push(v)}
  setCustomParameters(v){calls.push(v)}
 }
 const grant=createWebCalendarGrant({clock:()=>now,load:async()=>({auth:{},api:{
  GoogleAuthProvider:Provider,signInWithPopup:async()=>({user:{uid:'test-firebase-identity'}}),signOut:async()=>calls.push('separate auth session cleared')
 }})});
 await assert.rejects(grant.authorize(),/loading/);
 await grant.prepare();
 const {account}=await grant.authorize();
 assert.equal(account.length,64);assert.equal(grant.token(account),TOKEN);assert.equal(grant.token(alpha),null);
 // Asking for a wrong account fails closed; a new consent is necessary to use the grant again.
 assert.equal(grant.token(account),null);
 assert.deepEqual(calls,[googleDatesScope,{prompt:'select_account'},'separate auth session cleared']);
 const next=await grant.authorize();now+=46*60_000;assert.equal(grant.token(next.account),null);
});
test('coordinator creates no calendar before date approval and uses the same calendar after reopening',async()=>{
 const log=[],stash=storage(),calendarId='loomfixture@group.calendar.google.com';let marker=null;
 const grant={token:()=>TOKEN},factory=()=>createGoogleDateCoordinator({getScope:()=>alpha,grant,today:date,storage:stash,readPlans:async()=>[plan],
  makeTransport:()=>async({method,path,body})=>{
   log.push({method,path,body});
   if(method==='POST'&&path==='calendars'){marker=body.description;return {status:200,data:{id:calendarId,description:marker}}}
   if(method==='GET'&&path.endsWith('/events'))return {status:200,data:{items:[]}};
   if(method==='GET')return {status:200,data:{id:calendarId,description:marker}};
   if(method==='POST'&&path.endsWith('/events'))return {status:200,data:{id:body.id}};
   throw Error('unexpected request')
  }});
 const args={account:alpha,token:TOKEN,entries:[plan],approved:[],active:()=>true};
 await assert.rejects(factory().sync(args),/Choose a date/);assert.deepEqual(log,[]);
 const approved={...args,approved:[plan.id]};
 const result=await factory().sync(approved);
 assert.equal(result.created,1);assert.equal(result.changed,true);
 assert.equal(log.filter(x=>x.path==='calendars').length,1);
 assert.deepEqual(factory().approved(alpha),[plan.id]);
 assert.ok(log.every(x=>!JSON.stringify(x).includes('private')||JSON.stringify(x.body?.extendedProperties||{}).includes('private')));
 await factory().sync(approved);
 assert.equal(log.filter(x=>x.path==='calendars').length,1);
});