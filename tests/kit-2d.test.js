// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { circle, line, poly, rect, signedArea2 } from '../src/kit/shapes2d.js';
import { part, repeat, walkParts } from '../src/kit/part.js';

test('kit 2D: rect is a closed counter-clockwise loop around its centre', () => {
  const r = rect(4, 2, [1, 0]);
  assert.equal(r.closed, true);
  assert.deepEqual(r.points, [[-1, -1], [3, -1], [3, 1], [-1, 1]]);
  near(signedArea2(r.points), 16);
});

test('kit 2D: circle and ellipse points lie on their curve', () => {
  const c = circle(2, 1, 16);
  assert.equal(c.points.length, 16);
  for (const [x, y] of c.points) near((x / 2) ** 2 + y ** 2, 1, 1e-12);
  assert.ok(signedArea2(c.points) > 0);
});

test('kit 2D: poly turns clockwise input counter-clockwise; line stays open and in order', () => {
  const p = poly([[0, 0], [0, 1], [1, 0]]);
  assert.ok(signedArea2(p.points) > 0);
  const l = line([[0, 0], [1, 1], [2, 0]]);
  assert.equal(l.closed, false);
  assert.deepEqual(l.points, [[0, 0], [1, 1], [2, 0]]);
  assert.throws(() => poly([[0, 0], [1, 1]]));
  assert.throws(() => line([[0, 0]]));
});

test('kit: part copies its inputs and checks its name', () => {
  const at = /** @type {[number, number, number]} */ ([1, 2, 3]);
  const p = part('mast-main', at, [], { tags: ['masts.count'], joint: 'yard' });
  at[0] = 9;
  assert.deepEqual(p.at, [1, 2, 3]);
  assert.deepEqual(p.turnDeg, [0, 0, 0]);
  assert.equal(p.joint, 'yard');
  assert.throws(() => part('Mast', [0, 0, 0], []));
  assert.throws(() => part('mast.main', [0, 0, 0], []));
});

test('kit: repeat flattens one level and passes the index', () => {
  assert.deepEqual(repeat(3, (i) => i * 2), [0, 2, 4]);
  assert.deepEqual(repeat(2, (i) => [i, i]), [0, 0, 1, 1]);
});

test('kit: walkParts visits every part with its path', () => {
  const tree = part('ship', [0, 0, 0], [part('hull', [0, 0, 0], []), part('mast', [0, 0, 0], [part('yard', [0, 5, 0], [])])]);
  /** @type {string[]} */
  const seen = [];
  walkParts(tree, (_, path) => seen.push(path.join('/')));
  assert.deepEqual(seen, ['ship', 'ship/hull', 'ship/mast', 'ship/mast/yard']);
});
