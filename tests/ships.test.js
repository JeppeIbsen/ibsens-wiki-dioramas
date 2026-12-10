// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { deckAt, halfBreadthAt, keelAt, stationSpacing } from '../assets/ships/hull-form.js';
import { hullSection } from '../assets/ships/hull.js';
import { carrack } from '../assets/ships/carrack.js';
import { caravel, caravelSails } from '../assets/ships/caravel.js';
import { PALETTE } from '../assets/palette.js';
import { flattenParts, walkRigidParts } from '../src/kit/flatten.js';
import { walkParts } from '../src/kit/part.js';
import { signedArea2 } from '../src/kit/shapes2d.js';

/**
 * @param {import('../assets/ships/ship.js').ShipAsset} ship
 * @returns {import('../src/kit/flatten.js').RigidPart[]}
 */
function rigidParts(ship) {
  /** @type {import('../src/kit/flatten.js').RigidPart[]} */
  const out = [];
  walkRigidParts(flattenParts(ship.root), (r) => out.push(r));
  return out;
}

/** @param {import('../assets/ships/ship.js').ShipAsset} ship */
function allTags(ship) {
  /** @type {string[]} */
  const tags = [];
  walkParts(ship.root, (p) => tags.push(...p.tags));
  return new Set(tags);
}

/**
 * Extent of the root rigid part (hull, castles, masts) along one axis.
 * @param {import('../src/kit/flatten.js').RigidPart} rigid
 * @param {number} axis 0 x, 1 y, 2 z
 */
function extent(rigid, axis) {
  const v = rigid.mesh.positions.filter((_, i) => i % 3 === axis);
  return [Math.min(...v), Math.max(...v)];
}

const FORM = {
  length: 19, beam: 6, draft: 2, freeboard: 1.4, sheer: 1, keelRise: 1.7,
  bowFullness: 2.2, sternFullness: 3.2, tumblehome: 0.86, bilge: 0.85, bulwark: 0.9,
};

test('hull form: widest amidships, closed at the ends; deck and keel rise toward the ends', () => {
  near(halfBreadthAt(FORM, 0), 3);
  near(halfBreadthAt(FORM, 1), 0);
  near(halfBreadthAt(FORM, -1), 0);
  assert.ok(halfBreadthAt(FORM, -0.8) > halfBreadthAt(FORM, 0.8), 'the stern stays fuller than the bow');
  assert.ok(deckAt(FORM, 0.9) > deckAt(FORM, 0));
  near(keelAt(FORM, 0), -2);
  assert.ok(keelAt(FORM, 1) > keelAt(FORM, 0.6));
  const u = stationSpacing(5);
  near(u[0], -1); near(u[4], 1); near(u[2], 0, 1e-12);
});

test('hull: every section is a counter-clockwise loop with the same point count', () => {
  const counts = new Set();
  for (const u of stationSpacing(17).slice(1, -1)) {
    const s = hullSection(FORM, u);
    counts.add(s.points.length);
    assert.ok(signedArea2(s.points) > 0, `section at u=${u.toFixed(2)} runs clockwise`);
  }
  assert.equal(counts.size, 1);
});

test('carrack: size follows the settings, with castles, three masts and six sails', () => {
  const ship = carrack({ deck: 18.9, beam: 6, masts: 3 });
  const [root, ...moving] = rigidParts(ship);
  const [zMin, zMax] = extent(root, 2);
  assert.ok(zMin < -9.45 && zMin > -9.45 - 0.38 * 18.9 - 0.5, 'the bowsprit reaches forward of the deck');
  near(zMax, 9.45, 0.05);
  const [xMin, xMax] = extent(root, 0);
  near(xMax - xMin, 6, 0.4);
  assert.deepEqual(moving.map((r) => `${r.name}:${r.joint}`).sort(), ['rudder:rudder', 'yard-fore:yard', 'yard-main:yard', 'yard-mizzen:lateen', 'yard-sprit:yard']);
  assert.ok(root.names.includes('aftcastle') && root.names.includes('forecastle'));
  for (const id of ['hull.shape', 'hull.stern', 'castle.aft', 'castle.fore', 'bowsprit', 'masts.count', 'sails.fore', 'sails.main', 'sails.mizzen', 'sails.sprit', 'sails.top']) {
    assert.ok(allTags(ship).has(id), `carrack lacks ${id}`);
  }
});

test('carrack: sails billow; hull and spars do not', () => {
  const parts = rigidParts(carrack());
  assert.equal(parts[0].clothNormal, null);
  for (const r of parts.filter((p) => p.name.startsWith('yard-'))) assert.ok(r.clothNormal, `${r.name} has no cloth`);
  const mizzen = parts.find((p) => p.name === 'yard-mizzen');
  near(Math.abs(mizzen?.clothNormal?.[0] ?? 0), 1, 1e-9);
});

test('caravel: rigs give the right sails, masts and castles', () => {
  assert.deepEqual(caravelSails('latina', 3, undefined), ['lateen', 'lateen', 'lateen']);
  assert.deepEqual(caravelSails('square', 3, undefined), ['square', 'square', 'square']);
  assert.deepEqual(caravelSails('redonda', 4, undefined), ['square', 'lateen', 'lateen', 'lateen']);
  assert.throws(() => caravelSails('mixed', 3, undefined));
  const joints = (/** @type {import('../assets/ships/ship.js').ShipAsset} */ s) => rigidParts(s).filter((r) => r.name.startsWith('yard-')).map((r) => r.joint);
  assert.deepEqual(joints(caravel({ rig: 'latina' })), ['lateen', 'lateen', 'lateen']);
  assert.deepEqual(joints(caravel({ rig: 'square' })), ['yard', 'yard', 'yard']);
  const redonda = caravel({ rig: 'redonda' });
  assert.equal(redonda.settings.masts, 4);
  assert.deepEqual(joints(redonda), ['yard', 'lateen', 'lateen', 'lateen']);
  assert.ok(rigidParts(redonda)[0].names.includes('forecastle'));
  assert.ok(!rigidParts(caravel({ rig: 'latina' }))[0].names.includes('forecastle'));
});

test('caravel: rig tags match the caravel checklist ids', () => {
  assert.ok(allTags(caravel({ rig: 'latina' })).has('sails.latina'));
  assert.ok(allTags(caravel({ rig: 'mixed', masts: 2, sails: ['square', 'lateen'] })).has('sails.mixed'));
  const redonda = allTags(caravel({ rig: 'redonda' }));
  for (const id of ['redonda.foremast', 'redonda.others', 'redonda.castles', 'hull.frame', 'deck']) assert.ok(redonda.has(id), id);
});

test('ships: every colour is in the palette', () => {
  for (const ship of [carrack(), caravel(), caravel({ rig: 'redonda' })]) {
    for (const r of rigidParts(ship)) {
      for (const name of [...r.mesh.colours, ...r.lines.colours]) assert.ok(Object.hasOwn(PALETTE, name), `no palette colour "${name}"`);
    }
  }
});
