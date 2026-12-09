import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSetupReply as parse} from '../app/onboarding.js';

const goals={key:'goals',multi:true,options:[
 ['cycle','Periods and cycle'],['pills','Pill routines'],['mood','Mood and energy'],
 ['desire','Sexual desire'],['hormones','Learning about hormones']
]};
const context={key:'context',multi:true,options:[
 ['pcos',"I have a clinician's diagnosis of PCOS"],['hormonal-bc','I use hormonal contraception'],
 ['clinician-care','I get care for another hormone-related condition']
]};
const pills={key:'pillTracking',multi:false,options:[[true,'Show pill tracking'],[false,'Not right now']]};
const style={key:'checkinStyle',multi:false,options:[['brief','Keep it short'],['reflective','Make space to reflect']]};
const memory={key:'memoryTopics',multi:true,options:[['mood','Mood and energy'],['hormones','Hormone education']]};

test('matches exact labels and aliases with optional commas and deduplication',()=>{
 assert.deepEqual(parse(' Periods AND cycle, mood , Periods. ',goals),{kind:'match',values:['cycle','mood']});
 assert.deepEqual(parse('Sex drive, hormoneS',goals),{kind:'match',values:['desire','hormones']});
 assert.deepEqual(parse('REFLECTIVE',style),{kind:'match',values:['reflective']});
});

test('unknown, negated or partial matches cannot update the selection',()=>{
 for(const raw of ['I might want pill routines','cycle and pills','pills, a private note','mood,','', 'cycle, skip']){
  assert.deepEqual(parse(raw,goals),{kind:'unknown'});
 }
 assert.deepEqual(parse('brief, reflect',style),{kind:'unknown'});
 assert.deepEqual(parse('cycle foo',goals),{kind:'unknown'});
});

test('health context only matches explicit affirmed statements',()=>{
 for(const raw of ['PCOS','I think I have PCOS','maybe it is PCOS','not diagnosed with PCOS','I don’t use hormonal contraception']){
  assert.deepEqual(parse(raw,context),{kind:'unknown'});
 }
 assert.deepEqual(parse('I have a clinician’s diagnosis of PCOS',context),{kind:'match',values:['pcos']});
 assert.deepEqual(parse('My clinician diagnosed me with PCOS',context),{kind:'match',values:['pcos']});
});

test('affirmative, negative, skip and visible memory options remain distinct',()=>{
 assert.deepEqual(parse('yes',pills),{kind:'match',values:[true]});
 assert.deepEqual(parse('No thanks.',pills),{kind:'match',values:[false]});
 assert.deepEqual(parse('Prefer not to answer',pills),{kind:'skip'});
 assert.deepEqual(parse('keep memory as is',memory),{kind:'skip'});
 assert.deepEqual(parse('none',context),{kind:'skip'});
 assert.deepEqual(parse('periods',memory),{kind:'unknown'});
 assert.deepEqual(parse('hormones',memory),{kind:'match',values:['hormones']});
});
