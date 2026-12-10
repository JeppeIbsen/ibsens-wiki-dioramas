// @ts-check
/**
 * Puts a ship together from a type's spec: hull, castles, masts with their sails, bowsprit and
 * neutral rigging. Type builders (carrack.js, caravel.js) turn a handful of settings into a spec.
 */
import { part } from '../../src/kit/part.js';
import { buildCastle } from './castles.js';
import { buildHull } from './hull.js';
import { buildBowsprit, buildMast, buildShrouds, buildStays } from './rig.js';

/** @typedef {import('./hull-form.js').HullForm} HullForm */
/** @typedef {import('./rig.js').MastSpec} MastSpec */
/** @typedef {import('./rig.js').SailKind} SailKind */

/**
 * @typedef {object} ShipSpec
 * @property {string} type
 * @property {Record<string, unknown>} settings as given, with defaults filled in
 * @property {HullForm} form
 * @property {string[]} hullTags
 * @property {import('./castles.js').CastleSpec[]} castles
 * @property {MastSpec[]} masts bow first
 * @property {string[]} mastTags
 * @property {import('./rig.js').BowspritSpec} bowsprit
 */

/**
 * @typedef {object} ShipAsset
 * @property {string} type
 * @property {Record<string, unknown>} settings
 * @property {import('../../src/kit/part.js').Part} root
 * @property {{ length: number, beam: number }} hull what buoyancy samples
 */

/**
 * @typedef {object} MastPlace a row of a type's mast table
 * @property {string} name
 * @property {number} u
 * @property {number} height share of the deck length
 * @property {number} squareYard square yard length as a share of the beam
 */

/** A lateen yard is longer than its mast is tall. */
const LATEEN_YARD = 1.15;

/**
 * Turns a type's mast table and a sail per mast into mast specs.
 * @param {MastPlace[]} table bow first
 * @param {HullForm} form
 * @param {SailKind[]} sails one per mast
 * @param {(place: MastPlace, sail: SailKind) => { sailTags: string[], topTags: string[] }} tagsFor
 * @returns {MastSpec[]}
 */
export function placeMasts(table, form, sails, tagsFor) {
  if (sails.length !== table.length) throw new Error(`${table.length} masts need ${table.length} sails, got ${sails.length}`);
  return table.map((place, i) => {
    const height = place.height * form.length;
    const yard = sails[i] === 'lateen' ? height * LATEEN_YARD : place.squareYard * form.beam;
    return { name: place.name, u: place.u, height, yard, sail: sails[i], ...tagsFor(place, sails[i]) };
  });
}

/**
 * Builds the part tree of a ship.
 * @param {ShipSpec} spec
 * @returns {ShipAsset}
 */
export function buildShip(spec) {
  const { form } = spec;
  const root = part('ship', [0, 0, 0], [
    buildHull(form, spec.hullTags),
    ...spec.castles.map((c) => buildCastle(form, c)),
    part('masts', [0, 0, 0], spec.masts.map((m) => buildMast(form, m)), { tags: spec.mastTags }),
    buildBowsprit(form, spec.bowsprit),
    part('rigging', [0, 0, 0], [buildShrouds(form, spec.masts), buildStays(form, spec.masts, spec.bowsprit)]),
  ]);
  return { type: spec.type, settings: spec.settings, root, hull: { length: form.length, beam: form.beam } };
}
