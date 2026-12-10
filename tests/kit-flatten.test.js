// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.js';
import { near } from './helpers/near.js';
import { applyToPoint, compose, placement } from '../src/kit/transform.js';
import { flattenParts, walkRigidParts } from '../src/kit/flatten.js';
import { part } from '../src/kit/part.js';
import { box, cloth, rope } from '../src/kit/solids.js';

test('transform: placement matches three.js XYZ Euler order', () => {
  const m = placement([1, 2, 3], [17, 29, 40]);
  const ref = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(17 * Math.PI / 180, 29 * Math.PI / 180, 40 * Math.PI / 180, 'XYZ'));
  ref.setPosition(1, 2, 3);
  const e = ref.elements; // column-major
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) near(m[r * 4 + c], e[c * 4 + r], 1e-12);
});

test('transform: compose applies the right-hand transform first', () => {
  const turn = placement([0, 0, 0], [0, 90, 0]);
  const move = placement([10, 0, 0], [0, 0, 0]);
  const p = applyToPoint(compose(move, turn), 1, 0, 0); // turn +x to -z, then move
  near(p[0], 10, 1e-12); near(p[2], -1, 1e-12);
});

test('flatten: static parts merge into the root, moved into its frame', () => {
  const tree = part('ship', [0, 0, 0], [
    part('hull', [0, 1, 0], [box([2, 2, 2], 'wood')], { tags: ['hull.shape'] }),
    part('mast', [0, 2, 0], [rope([[0, 0, 0], [0, 10, 0]], 'rope')]),
  ]);
  const rigid = flattenParts(tree);
  assert.equal(rigid.children.length, 0);
  assert.deepEqual(rigid.names, ['ship', 'hull', 'mast']);
  assert.deepEqual(rigid.tags, ['hull.shape']);
  const ys = rigid.mesh.positions.filter((_, i) => i % 3 === 1);
  assert.deepEqual([Math.min(...ys), Math.max(...ys)], [0, 2]);
  assert.deepEqual(rigid.lines.positions, [0, 2, 0, 0, 12, 0]);
  assert.deepEqual(rigid.lines.colours, ['rope']);
  assert.equal(rigid.clothNormal, null);
});

test('flatten: a part with a joint becomes its own rigid part, placed through static parents', () => {
  const yard = part('yard', [0, 8, 0], [cloth([[-3, -4], [3, -4], [3, 0], [-3, 0]], 'sail')], { joint: 'yard' });
  const tree = part('ship', [0, 0, 0], [part('mast', [0, 0, -5], [yard])]);
  const rigid = flattenParts(tree);
  assert.equal(rigid.mesh.positions.length, 0);
  assert.equal(rigid.children.length, 1);
  const y = rigid.children[0];
  assert.equal(y.joint, 'yard');
  assert.deepEqual(applyToPoint(y.rest, 0, 0, 0), [0, 8, -5]);
  assert.deepEqual(y.clothNormal, [0, 0, 1]);
  assert.equal(y.mesh.cloth.length, (y.mesh.positions.length / 3) * 4);
});

test('flatten: cloth directions turn with their part; rigid shapes get zero cloth', () => {
  const sail = part('sail', [0, 0, 0], [cloth([[0, 0], [2, 0], [2, 2], [0, 2]], 'sail')], { turnDeg: [0, 90, 0] });
  const rigid = flattenParts(part('yard', [0, 0, 0], [sail, box([1, 1, 1], 'wood')], { joint: 'yard' }));
  const n = rigid.clothNormal ?? [0, 0, 0];
  near(n[0], 1, 1e-12); near(n[2], 0, 1e-12);
  assert.deepEqual(rigid.mesh.cloth.slice(-4), [0, 0, 0, 0]);
});

test('flatten: walkRigidParts visits all rigid parts', () => {
  const tree = part('a', [0, 0, 0], [part('b', [0, 0, 0], [part('c', [0, 0, 0], [], { joint: 'vane' })], { joint: 'yard' })]);
  /** @type {string[]} */
  const seen = [];
  walkRigidParts(flattenParts(tree), (r) => seen.push(r.name));
  assert.deepEqual(seen, ['a', 'b', 'c']);
});
