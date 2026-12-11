import test from 'node:test';
import assert from 'node:assert/strict';
import {GROVES,createGrove,selectGroveTile,lightGrovePath,undoGrovePath,hintGrovePath,isGroveComplete,restoreGrove} from '../app/loom-dream-grove.js';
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
 assert.equal(createGrove(GROVES.length).chapter,GROVES.length);
});

test('generated groves are reproducible, diverse and solvable well past the curated levels',()=>{
 const boards=new Set();
 const sizes=new Set();
 for(const i of [...Array.from({length:320},(_,n)=>n+GROVES.length),8129,1000000]){
  let state=createGrove(i);
  assert.equal(state.chapter,i);
  assert.deepEqual(state,createGrove(i));
  assert.ok(state.stage.rows.every(row=>row.length===5));
  boards.add(state.tiles.join(''));
  sizes.add(Object.keys(state.stage.goals).length);
  for(let j=0;j<8&&!isGroveComplete(state);j++){
   const hint=hintGrovePath(state);
   assert.ok(hint.length>=3,'missing path for grove '+i);
   state=play(state,hint);
  }
  assert.ok(isGroveComplete(state),'unsolved grove '+i);
 }
 assert.ok(boards.size>=320);
 assert.deepEqual([...sizes].sort(),[3,4]);
});
test('validating a saved move log restores a partly lit grove and its undo',()=>{
 const initial=createGrove(20);
 const path=hintGrovePath(initial);
 const lit=play(initial,path);
 const saved={chapter:20,moves:[path,[0,0,0],path]};
 assert.deepEqual(restoreGrove(JSON.parse(JSON.stringify(saved))),lit);
 assert.deepEqual(undoGrovePath(restoreGrove(saved)),initial);
 assert.deepEqual(restoreGrove({chapter:-1,moves:null}),createGrove());
});
