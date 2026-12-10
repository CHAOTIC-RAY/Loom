import test from 'node:test';
import assert from 'node:assert/strict';
import {GROVES,createGrove,selectGroveTile,lightGrovePath,undoGrovePath,hintGrovePath,isGroveComplete} from '../app/loom-dream-grove.js';
const play=(state,path)=>lightGrovePath(path.reduce(selectGroveTile,state));
test('only adjacent matching tiles form a path; retracing is allowed',()=>{
 const stage=createGrove(),a=selectGroveTile(stage,0);
 assert.strictEqual(selectGroveTile(a,7),a);
 assert.strictEqual(selectGroveTile(a,6),a);
 assert.strictEqual(selectGroveTile(a,2),a);
 assert.strictEqual(selectGroveTile(a,-1),a);
 const b=[1,6,5].reduce(selectGroveTile,a);
 assert.deepEqual(b.path,[0,1,6,5]);
 assert.deepEqual(selectGroveTile(b,6).path,[0,1,6]);
 assert.strictEqual(lightGrovePath(a),a);
});
test('lighting clears tiles and increments only its own goal, undo restores it',()=>{
 const start=createGrove(),lit=play(start,[0,1,6,5]);
 assert.equal(lit.counts.R,4);
 assert.equal(lit.tiles[0],null);
 assert.equal(lit.tiles[2],'L');
 assert.deepEqual(lit.path,[]);
 assert.deepEqual(undoGrovePath(lit),start);
 assert.strictEqual(undoGrovePath(start),start);
});
test('every grove can be completed through optional hints without a timer',()=>{
 for(let i=0;i<GROVES.length;i++){
  let state=createGrove(i);
  for(let move=0;move<10&&!isGroveComplete(state);move++){
   const hint=hintGrovePath(state);
   assert.ok(hint.length>=3,state.stage.name);
   state=play(state,hint);
  }
  assert.ok(isGroveComplete(state),state.stage.name);
 }
 assert.equal(createGrove(GROVES.length).chapter,0);
});
