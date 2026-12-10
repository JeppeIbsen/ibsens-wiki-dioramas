// @ts-check
/**
 * Masts, yards, sails and the bowsprit, plus neutral rigging (shrouds and stays drawn as
 * one-pixel ropes). A yard and its sails form one part with a joint, so the whole sail swings
 * round the mast; square yards use the 'yard' joint, lateen yards the 'lateen' joint.
 */
import { part } from '../../src/kit/part.js';
import { cloth, cyl, rope } from '../../src/kit/solids.js';
import { deckAt, railPoint, zAt } from './hull-form.js';

/** @typedef {import('./hull-form.js').HullForm} HullForm */
/** @typedef {import('../../src/kit/part.js').Part} Part */
/** @typedef {import('../../src/kit/part.js').Vec3} Vec3 */
/** @typedef {'square' | 'square+top' | 'lateen'} SailKind */

/**
 * @typedef {object} MastSpec
 * @property {string} name 'fore', 'main', 'mizzen' or 'bonaventure'
 * @property {number} u where it stands, -1 stern to 1 bow
 * @property {number} height above the deck, metres
 * @property {number} yard square yard length, or lateen yard length, metres
 * @property {SailKind} sail
 * @property {string[]} sailTags checklist ids of its main sail
 * @property {string[]} topTags checklist ids of its topsail, if any
 */

/**
 * @typedef {object} BowspritSpec
 * @property {number} length
 * @property {number} angleDeg rise above the horizontal
 * @property {{ width: number, drop: number, tags: string[] } | null} spritsail
 * @property {string[]} tags
 */

const DEG = Math.PI / 180;
/** Lateen yard: slant above the horizontal, and the share of its length forward of the mast. */
const LATEEN_SLANT_DEG = 50;
const LATEEN_FORWARD = 0.42;
const SAIL_CELLS = /** @type {[number, number]} */ ([6, 6]);

/**
 * Mast radius at the deck: thick enough to read as a line of 2-3 px in the medium shot.
 * @param {MastSpec} mast
 */
function mastRadius(mast) {
  return 0.1 + 0.012 * mast.height;
}

/**
 * A horizontal spar along x, centred on the part's origin.
 * @param {number} length
 * @param {number} radius
 * @returns {Part}
 */
function crossSpar(length, radius) {
  return part('spar', [-length / 2, 0, 0], [cyl(radius, radius * 0.6, length, 'spar')], { turnDeg: [0, 0, -90] });
}

/**
 * A square sail hanging from its yard: the head along the yard, the foot as wide or wider.
 * @param {string} name
 * @param {[number, number]} widths head and foot
 * @param {number} drop
 * @param {number} z offset forward (negative) of the yard
 * @param {string[]} tags
 * @returns {Part}
 */
function squareSail(name, widths, drop, z, tags) {
  const [head, foot] = widths;
  const corners = /** @type {[number, number][]} */ ([[-foot / 2, -drop], [foot / 2, -drop], [head / 2, 0], [-head / 2, 0]]);
  return part(name, [0, -0.15, z], [cloth(corners, 'sail', { cells: SAIL_CELLS })], { tags });
}

/**
 * The course yard and sail, with a topsail above for 'square+top'. Pivot on the mast axis.
 * @param {MastSpec} mast
 * @param {number} yardHeight above the mast's foot
 * @returns {Part}
 */
function buildSquareYard(mast, yardHeight) {
  const front = -(mastRadius(mast) + 0.15);
  const drop = mast.height * 0.62;
  /** @type {Part[]} */
  const children = [part('course-yard', [0, 0, front], [crossSpar(mast.yard, 0.1)]), squareSail('course', [mast.yard * 0.94, mast.yard], drop, front - 0.1, mast.sailTags)];
  if (mast.sail === 'square+top') {
    const rise = mast.height * 0.97 - yardHeight + 0.4;
    const top = mast.yard * 0.42;
    children.push(part('top-yard', [0, rise, front], [crossSpar(top, 0.07)]), part('topsail', [0, rise, 0], [squareSail('topsail-cloth', [top * 0.94, mast.yard * 0.6], rise - 0.3, front - 0.1, [])], { tags: mast.topTags }));
  }
  return part(`yard-${mast.name}`, [0, yardHeight, 0], children, { joint: 'yard' });
}

/**
 * A lateen yard slanting up toward the stern, with its triangular sail below it.
 * Pivot on the mast axis at the hoist; the sail lies in the fore-and-aft plane.
 * @param {MastSpec} mast
 * @param {number} hoist above the mast's foot
 * @returns {Part}
 */
function buildLateenYard(mast, hoist) {
  const s = Math.sin(LATEEN_SLANT_DEG * DEG);
  const c = Math.cos(LATEEN_SLANT_DEG * DEG);
  const a = mast.yard * LATEEN_FORWARD;
  const b = mast.yard - a;
  const side = mastRadius(mast) + 0.15;
  const spar = part('lateen-yard', [side, -a * s, -a * c], [cyl(0.1, 0.06, mast.yard, 'spar')], { turnDeg: [90 - LATEEN_SLANT_DEG, 0, 0] });
  const clewY = 2.6 - hoist;
  // Cloth is drawn in its own x-y plane and turned so local x runs toward the bow (-z).
  const tack = [a * c, -a * s];
  const peak = [-b * c, b * s];
  const clew = [-b * c * 0.85, clewY];
  const corners = /** @type {[number, number][]} */ ([tack, clew, peak, peak]);
  const sail = part('lateen-sail', [side + 0.1, 0, 0], [cloth(corners, 'sail', { cells: SAIL_CELLS })], { turnDeg: [0, 90, 0], tags: mast.sailTags });
  return part(`yard-${mast.name}`, [0, hoist, 0], [spar, sail], { joint: 'lateen' });
}

/**
 * A mast standing on the deck at u, with its yard and sails.
 * @param {HullForm} form
 * @param {MastSpec} mast
 * @returns {Part}
 */
export function buildMast(form, mast) {
  const foot = deckAt(form, mast.u) - 0.4;
  const r = mastRadius(mast);
  const pole = cyl(r, r * 0.55, mast.height + 0.4, 'spar');
  const yard = mast.sail === 'lateen' ? buildLateenYard(mast, mast.height * 0.88 + 0.4) : buildSquareYard(mast, mast.height * 0.8 + 0.4);
  return part(`mast-${mast.name}`, [0, foot, zAt(form, mast.u)], [pole, yard]);
}

/**
 * The bowsprit: a spar rising forward from the stem, with an optional spritsail beneath it.
 * @param {HullForm} form
 * @param {BowspritSpec} spec
 * @returns {Part}
 */
export function buildBowsprit(form, spec) {
  const angle = spec.angleDeg * DEG;
  const spar = cyl(0.16, 0.08, spec.length + 1.5, 'spar');
  /** @type {Part[]} */
  const children = [part('bowsprit-spar', [0, -1.5 * Math.sin(angle), 1.5 * Math.cos(angle)], [spar], { turnDeg: [spec.angleDeg - 90, 0, 0] })];
  if (spec.spritsail) {
    const out = spec.length * 0.78;
    const at = /** @type {Vec3} */ ([0, out * Math.sin(angle) - 0.3, -out * Math.cos(angle)]);
    const sail = squareSail('spritsail', [spec.spritsail.width, spec.spritsail.width], spec.spritsail.drop, -0.1, spec.spritsail.tags);
    children.push(part('yard-sprit', at, [crossSpar(spec.spritsail.width * 1.05, 0.07), sail], { joint: 'yard' }));
  }
  return part('bowsprit', [0, deckAt(form, 1) + form.bulwark * 0.6, zAt(form, 1)], children, { tags: spec.tags });
}

/**
 * Where a mast's shrouds and stays meet it: a point high on the mast, in ship coordinates.
 * @param {HullForm} form
 * @param {MastSpec} mast
 * @param {number} share of the height above the deck
 * @returns {Vec3}
 */
function mastPoint(form, mast, share) {
  return [0, deckAt(form, mast.u) + mast.height * share, zAt(form, mast.u)];
}

/**
 * Shrouds: three per side from high on each mast down to the rail just aft of it.
 * @param {HullForm} form
 * @param {MastSpec[]} masts
 * @returns {Part}
 */
export function buildShrouds(form, masts) {
  const ropes = masts.flatMap((mast) => [1, -1].flatMap((side) => [0.06, 0.1, 0.14].map((back) => {
    const [x, y, z] = railPoint(form, Math.max(-1, mast.u - back), /** @type {1 | -1} */ (side));
    return rope([mastPoint(form, mast, 0.78), [x + side * 0.15, y, z]], 'rope');
  })));
  return part('shrouds', [0, 0, 0], ropes);
}

/**
 * Stays: from each masthead forward, to the next mast's foot or, from the foremost, to the
 * bowsprit's end.
 * @param {HullForm} form
 * @param {MastSpec[]} masts ordered bow first
 * @param {BowspritSpec} bowsprit
 * @returns {Part}
 */
export function buildStays(form, masts, bowsprit) {
  const angle = bowsprit.angleDeg * DEG;
  const sprit = /** @type {Vec3} */ ([0, deckAt(form, 1) + form.bulwark * 0.6 + bowsprit.length * Math.sin(angle), zAt(form, 1) - bowsprit.length * Math.cos(angle)]);
  const ropes = masts.map((mast, i) => {
    const to = i === 0 ? sprit : mastPoint(form, masts[i - 1], 0.05);
    return rope([mastPoint(form, mast, 0.93), to], 'rope');
  });
  return part('stays', [0, 0, 0], ropes);
}
