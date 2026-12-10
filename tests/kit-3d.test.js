// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { box, cloth, clothFreedom, cyl, extrude, loft, rope, triangulate } from '../src/kit/solids.js';
import { circle, poly, rect, signedArea2 } from '../src/kit/shapes2d.js';

/**
 * Signed volume enclosed by triangles; positive only if they all face outward.
 * @param {number[]} p
 */
function volume(p) {
  let v = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

test('kit 3D: triangulate covers a concave polygon exactly', () => {
  const l = poly([[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]]);
  const tris = triangulate(l.points);
  assert.equal(tris.length, 4);
  const area = tris.reduce((sum, t) => sum + signedArea2(t.map((i) => l.points[i])), 0);
  near(area, signedArea2(l.points));
  assert.ok(tris.every((t) => signedArea2(t.map((i) => l.points[i])) > 0));
});

test('kit 3D: box is closed, faces outward and has its size', () => {
  const b = box([2, 3, 4], 'wood', [10, 0, 0]);
  assert.equal(b.colours.length, 12);
  assert.equal(b.positions.length, 12 * 9);
  near(volume(b.positions), 24, 1e-9);
  const xs = b.positions.filter((_, i) => i % 3 === 0);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [9, 11]);
});

test('kit 3D: extrude of a concave outline keeps its volume', () => {
  const l = poly([[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]]);
  near(volume(extrude(l, 2, 'wood').positions), 5 * 2, 1e-9);
});

test('kit 3D: cyl stands on y = 0 and faces outward', () => {
  const c = cyl(1, 0.5, 4, 'mast', 64);
  const ys = c.positions.filter((_, i) => i % 3 === 1);
  near(Math.min(...ys), 0);
  near(Math.max(...ys), 4);
  near(volume(c.positions), (Math.PI * 4 * (1 + 0.5 + 0.25)) / 3, 0.02);
});

test('kit 3D: loft faces outward whichever way the stations run', () => {
  const s = (/** @type {number} */ z) => ({ z, outline: rect(2, 2) });
  near(volume(loft([s(0), s(1), s(3)], 'wood').positions), 12, 1e-9);
  near(volume(loft([s(3), s(1), s(0)], 'wood').positions), 12, 1e-9);
  assert.throws(() => loft([s(0), { z: 1, outline: circle(1) }], 'wood'));
});

test('kit 3D: loft paints per side band and station gap', () => {
  const stations = [{ z: 0, outline: rect(2, 2) }, { z: 1, outline: rect(2, 2) }, { z: 2, outline: rect(2, 2) }];
  const solid = loft(stations, (band, gap) => (band < 0 ? 'cap' : `b${band}g${gap}`));
  assert.deepEqual(solid.colours.slice(0, 2), ['b0g0', 'b0g0']);
  assert.ok(solid.colours.includes('b3g1'));
  assert.equal(solid.colours.filter((c) => c === 'cap').length, 4);
});

test('kit 3D: cloth is a split patch with freedom per vertex', () => {
  const sail = cloth([[0, 0], [4, 0], [4, 3], [0, 3]], 'sail', { cells: [4, 3] });
  assert.equal(sail.colours.length, 4 * 3 * 2);
  assert.equal(sail.cloth?.length, (sail.positions.length / 3) * 4);
  near(clothFreedom('sail', 0, 0.5), 0);
  near(clothFreedom('sail', 0.5, 0.5), 1);
  near(clothFreedom('flag', 0, 0.3), 0);
  near(clothFreedom('flag', 1, 0.3), 1);
  const lateen = cloth([[0, 0], [4, 0], [0, 6], [0, 6]], 'sail');
  const xs = lateen.positions.filter((_, i) => i % 3 === 0);
  near(Math.max(...xs), 4);
});

test('kit 3D: cloth can paint a design per cell', () => {
  const flag = cloth([[0, 0], [2, 0], [2, 1], [0, 1]], (u) => (u < 0.5 ? 'red' : 'gold'), { cells: [2, 1], hold: 'flag' });
  assert.deepEqual(flag.colours, ['red', 'red', 'gold', 'gold']);
});

test('kit 3D: rope joins its points in segments', () => {
  const r = rope([[0, 0, 0], [0, 5, 0], [2, 5, 0]], 'rope');
  assert.deepEqual(r.positions, [0, 0, 0, 0, 5, 0, 0, 5, 0, 2, 5, 0]);
});
