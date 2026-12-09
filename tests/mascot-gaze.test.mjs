import test from 'node:test';
import assert from 'node:assert/strict';
import {createMascotGaze} from '../app/mascot.js';

test('mascot tracks a rapid crossing without snapping to center or reversing',()=>{
 const gaze=createMascotGaze();
 gaze.sample(0);gaze.aim(-1,.35);
 for(let t=16;t<=512;t+=16)gaze.sample(t);
 const left=gaze.sample(512);
 assert.ok(left.x<-.97);
 assert.ok(left.focus>.99);
 gaze.aim(1,.35);
 const across=Array.from({length:22},(_,i)=>gaze.sample(528+i*16));
 assert.ok(across[0].x<-.55);
 assert.ok(across.at(-1).x>.95);
 assert.ok(across.every((pose,i)=>i===0||pose.x>=across[i-1].x));
 assert.equal(across.filter((pose,i)=>i>0&&pose.x>=0&&across[i-1].x<0).length,1);
 assert.ok(across.every(pose=>pose.focus>.99));
});

test('mascot follows elapsed time at different frame rates',()=>{
 function read(step){
  const gaze=createMascotGaze();
  gaze.sample(0);gaze.aim(.8,-.6);
  let pose;
  for(let now=step;now<=240;now+=step)pose=gaze.sample(now);
  return pose;
 }
 const fast=read(15),slow=read(40);
 for(const key of ['x','y','focus'])assert.ok(Math.abs(fast[key]-slow[key])<1e-9);
});

test('leaving relaxes gaze and focus; a paused stage resets',()=>{
 const gaze=createMascotGaze();
 gaze.sample(0);gaze.aim(1,1);
 for(let t=20;t<=600;t+=20)gaze.sample(t);
 gaze.leave();
 const early=gaze.sample(620);
 assert.ok(early.x>.8&&early.focus>.8);
 let resting;
 for(let t=640;t<=1600;t+=20)resting=gaze.sample(t);
 assert.deepEqual(resting,{x:0,y:0,focus:0,moving:false});
 gaze.aim(-1,.8);gaze.sample(1620);gaze.reset();
 assert.deepEqual(gaze.sample(9000),{x:0,y:0,focus:0,moving:false});
});