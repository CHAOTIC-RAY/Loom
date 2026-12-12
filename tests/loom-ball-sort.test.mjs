import test from 'node:test';
import assert from 'node:assert/strict';
import {ballSortMoveFloor,ballSortSolved,makeBallSort,moveBall,topBallStack,tubeCapacity} from '../app/loom-ball-sort.js';

test('Ball Sort moves only the top color stack, never into a full or non-matching tube',()=>{
 const board=[[0,1],[1,1,1],[],[2,2,2,2],[2]];
 assert.equal(moveBall(board,0,0),null);
 assert.equal(moveBall(board,2,0),null);
 assert.equal(moveBall(board,0,4),null);
 assert.equal(moveBall(board,4,3),null);
 assert.equal(moveBall(board,0,50),null);
 assert.deepEqual(moveBall(board,0,1),[[0],[1,1,1,1],[],[2,2,2,2],[2]]);
 assert.deepEqual(moveBall(board,0,2),[[0],[1,1,1],[1],[2,2,2,2],[2]]);
 assert.deepEqual(board,[[0,1],[1,1,1],[],[2,2,2,2],[2]]);
 assert.equal(ballSortSolved([[0,0],[0,0],[]]),false);
 assert.equal(ballSortSolved([[0,0,0,0],[],[1,1,1,1]]),true);
});
test('Contiguous matching balls move together, with a partial move when only one slot fits',()=>{
 const board=[[1,0,0],[0,0,0],[],[0,2,0]];
 assert.equal(topBallStack(board[0]),2);
 assert.equal(topBallStack(board[2]),0);
 assert.equal(topBallStack(board[3]),1);
 assert.deepEqual(moveBall(board,0,2),[[1],[0,0,0],[0,0],[0,2,0]]);
 assert.deepEqual(moveBall(board,0,1),[[1,0],[0,0,0,0],[],[0,2,0]]);
 assert.deepEqual(moveBall(board,3,2),[[1,0,0],[0,0,0],[0],[0,2]]);
 assert.deepEqual(board,[[1,0,0],[0,0,0],[],[0,2,0]]);
});
test('Every tested level is scrambled, deterministic, and comes with a legal solution',()=>{
 for(const level of [...Array.from({length:200},(_,i)=>i),10000,206372,Number.MAX_SAFE_INTEGER-1]){
  const {board,solution}=makeBallSort(level);let next=board;
  assert.deepEqual(makeBallSort(level),{board,solution});
  assert.equal(ballSortSolved(board),false,'Must start unsolved, level '+level);
  assert.ok(board.every(t=>t.length<=tubeCapacity));
  const count=board.length-2;
  for(let c=0;c<count;c++)assert.equal(board.flat().filter(v=>v===c).length,tubeCapacity);
  for(const [from,to] of solution){
   next=moveBall(next,from,to);
   assert.ok(next,'Invalid inverse move at level '+level);
  }
  assert.ok(ballSortMoveFloor(board)<=solution.length);assert.ok(ballSortSolved(next),'Solution did not finish level '+level);
 }
});
test('Ball Sort keeps the tutorial, then ramps up and varies later layouts',()=>{
 assert.deepEqual([0,1,2,5,10,17].map(level=>makeBallSort(level).board.length),[5,6,7,8,9,10]);
 assert.deepEqual(makeBallSort(0).board,[[0,0],[1,1,2],[2,2,2,1],[],[0,0,1]]);
 for(const [round,min] of [[1,8],[2,10],[3,10],[4,10],[5,12],[10,14],[17,16]])assert.ok(ballSortMoveFloor(makeBallSort(round).board)>=min, 'Level '+(round+1)+' should demand more moves');
 const layouts=new Set(Array.from({length:80},(_,i)=>JSON.stringify(makeBallSort(i+60).board)));
 assert.ok(layouts.size>70);
});
