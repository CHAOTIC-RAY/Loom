import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { shadeBoard, shadeHint, shadePalettes } from '../app/loom-shade-game.js';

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
