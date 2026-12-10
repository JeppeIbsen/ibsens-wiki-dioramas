// @ts-check
/**
 * A flag on a staff. The cloth hangs from the staff's top, turns downwind on its 'vane' joint
 * and ripples from the hoist to the fly. Designs are drawn cell by cell from a paint function.
 */
import { part } from '../../src/kit/part.js';
import { cloth, cyl } from '../../src/kit/solids.js';

/** Cells across and down: 18 across splits each quarter into nine stripes. */
const CELLS = /** @type {[number, number]} */ ([18, 8]);

/**
 * Castile: a gold castle on red.
 * @param {number} u 0-1 across the quarter
 * @param {number} v 0-1 up the quarter
 */
function castileQuarter(u, v) {
  return Math.abs(u - 0.5) < 0.2 && v > 0.2 && v < 0.75 ? 'heraldic-gold' : 'heraldic-red';
}

/**
 * Aragon: red and gold stripes, gold at both edges.
 * @param {number} u 0-1 across the quarter
 */
function aragonQuarter(u) {
  return Math.floor(u * 9) % 2 === 1 ? 'heraldic-red' : 'heraldic-gold';
}

/** @type {Readonly<Record<string, (u: number, v: number) => string>>} */
export const FLAG_DESIGNS = {
  /** fleet-1492 flags.royal: the heraldry of Castile and Aragon, quartered (Not stated: the layout). */
  'royal': (u, v) => {
    const qu = (u % 0.5) * 2;
    const qv = (v % 0.5) * 2;
    return (u < 0.5) === (v >= 0.5) ? castileQuarter(qu, qv) : aragonQuarter(qu);
  },
  /** fleet-1492 flags.captains: a green cross (Not stated: the white field; the F and Y are too small). */
  'green-cross': (u, v) => (Math.abs(u - 0.5) < 1 / 18 || Math.abs(v - 0.5) < 1 / 8 ? 'heraldic-green' : 'flag-white'),
};

/**
 * @typedef {object} FlagSettings
 * @property {string} design a key of FLAG_DESIGNS
 * @property {number} [width] metres
 * @property {number} [height] metres
 * @property {number} [staff] metres
 * @property {string[]} [tags] checklist ids the flag draws
 */

/**
 * @param {FlagSettings} given
 * @returns {{ type: string, settings: Record<string, unknown>, root: import('../../src/kit/part.js').Part }}
 */
export function flag(given) {
  const paint = FLAG_DESIGNS[given.design];
  if (!paint) throw new Error(`Unknown flag design "${given.design}"`);
  const { width = 1.4, height = 0.95, staff = 3.2 } = given;
  const corners = /** @type {[number, number][]} */ ([[0, -height], [width, -height], [width, 0], [0, 0]]);
  const fly = part('flag-cloth', [0.04, staff - 0.08, 0], [cloth(corners, paint, { cells: CELLS, hold: 'flag' })], { joint: 'vane', tags: given.tags ?? [] });
  const settings = { type: 'flag', design: given.design, width, height, staff };
  return { type: 'flag', settings, root: part('flag', [0, 0, 0], [cyl(0.035, 0.03, staff, 'spar'), fly]) };
}
