import test from 'node:test';import assert from 'node:assert/strict';import {makeAndroidCalendarPort} from '../app/loom-google-calendar-native.js';
test('no native Calendar adapter without the optional SDK bridge',()=>assert.equal(makeAndroidCalendarPort({}),null));
test('native bridge matches replies, exports no token, and only forwards allowed request fields',async()=>{
 const sent=[];let receive;
 const p={postMessage(value){sent.push(JSON.parse(value));},addEventListener(name,cb){assert.equal(name,'message');receive=cb;},removeEventListener(){receive=null;}};
 const bridge=makeAndroidCalendarPort(p);
 const opened=bridge.authorize(true);assert.deepEqual(sent.shift(),{op:'authorize',id:'calendar-1',interactive:true});
 receive({data:'{invalid'});
 receive({data:JSON.stringify({id:'calendar-23',status:200,data:{}})});
 receive({data:JSON.stringify({id:'calendar-1',status:200,data:null,token:'DO NOT RETURN'})});
 assert.deepEqual(await opened,{status:200,data:null});
 const call=bridge.request({method:'DELETE',path:'calendars/example',query:{sendUpdates:'none'},etag:'"abc"',token:'NEVER PASS TO NATIVE'});
 assert.deepEqual(sent.shift(),{op:'request',id:'calendar-2',method:'DELETE',path:'calendars/example',query:{sendUpdates:'none'},etag:'"abc"'});
 receive({data:JSON.stringify({id:'calendar-2',status:204,data:null})});
 assert.deepEqual(await call,{status:204,data:null});
 const pending=bridge.authorize();bridge.close();
 assert.deepEqual(await pending,{status:503,data:null});
 assert.equal(receive,null);
});
