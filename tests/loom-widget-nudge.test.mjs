import test from 'node:test';
import assert from 'node:assert/strict';
import {recentPartnerNudge,nudgeCanSend} from '../app/loom-widget-nudge.js';
const now=100_000_000;
test('receives only fresh, locally displayed partner nudges',()=>{
 const received={direction:'received',kind:'nudge',createdAt:now-1200};
 assert.equal(recentPartnerNudge([
  {...received,direction:'sent'},{...received,kind:'open-when'},
  {...received,createdAt:now-86_400_000},{...received,createdAt:now+1},received],now),received);
 assert.equal(recentPartnerNudge(null,now),null);
 assert.equal(recentPartnerNudge([{...received,createdAt:0}],now),null);
});
test('native route, offline and changed pairing are never authorization to send',()=>{
 assert.equal(nudgeCanSend({confirmed:false,current:true,online:true}),false);
 assert.equal(nudgeCanSend({confirmed:true,current:false,online:true}),false);
 assert.equal(nudgeCanSend({confirmed:true,current:true,online:false}),false);
 assert.equal(nudgeCanSend({confirmed:true,current:true,online:true}),true);
});

