import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { shadeBoard, shadeHint, shadePalettes, createShadeLevel, restoreShadeLevel } from '../app/loom-shade-game.js';

test('all curated gradients have distinct swatches, immutable anchors, and a solvable shuffle', () => {
  for (const palette of shadePalettes) {
    const { order, colors, anchors } = shadeBoard(palette, () => .1);
    equal(order.length, palette.side ** 2);
    equal(new Set(order).size, order.length);
    equal(new Set(colors).size, colors.length);
    deepEqual([...anchors].map(a => colors[a]), palette.corners);
    for (const i of anchors) equal(order[i], i);
    let solution;
    let remaining = order.length;
    while ((solution = shadeHint(order))) {
      const [a, b] = solution;
      ok(remaining-- > 0);
      ok(!anchors.has(a) && !anchors.has(b));
      [order[a], order[b]] = [order[b], order[a]];
    }
    ok(order.every((tile, i) => tile === i));
  }
});

test('identity shuffle still produces a puzzle', () => {
  const { order } = shadeBoard(shadePalettes[0], () => .9999999);
  ok(shadeHint(order));
});

test('seeded Shade Garden levels keep changing through a long campaign', () => {
  for (const palette of shadePalettes) {
    const boards=new Set();
    for(const i of [...Array.from({length:240},(_,j)=>j),10000,1000000]){
      const state=createShadeLevel(palette,i);
      equal(state.level,i);
      equal(state.side,i>=5?5:i>=2?Math.min(5,palette.side+1):palette.side);
      deepEqual(state,createShadeLevel(palette,i));
      equal(new Set(state.colors).size,state.order.length);
      const fingerprint=state.order.join(',');
      boards.add(fingerprint);
      let move, remaining=state.order.length;
      while((move=shadeHint(state.order))){
        const [a,b]=move;
        ok(!state.anchors.has(a)&&!state.anchors.has(b)&&remaining-->0);
        [state.order[a],state.order[b]]=[state.order[b],state.order[a]];
      }
      ok(state.order.every((swatch,j)=>swatch===j));
    }
    ok(boards.size>=225);
  }
});
test('Shade Garden can replay a deterministic shuffle and recover a saved move',()=>{
  const palette=shadePalettes[0], state=createShadeLevel(palette,14,2);
  const prior=state.order.slice(), [a,b]=shadeHint(prior);
  [state.order[a],state.order[b]]=[state.order[b],state.order[a]];
  state.undo.push(prior);
  deepEqual(restoreShadeLevel(palette,JSON.parse(JSON.stringify(state))),state);
  const invalid={level:14,attempt:2,order:Array(state.order.length).fill(2)};
  deepEqual(restoreShadeLevel(palette,invalid),createShadeLevel(palette,14,2));
  ok(createShadeLevel(palette,14,2).order.join()!==createShadeLevel(palette,14,3).order.join());
});
