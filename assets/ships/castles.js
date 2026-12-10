// @ts-check
/**
 * Castles: raised decks at the stern (aftcastle) or bow (forecastle), lofted so their walls
 * follow the hull's own breadth and sheer, with a rail around the top.
 */
import { part } from '../../src/kit/part.js';
import { loft } from '../../src/kit/solids.js';
import { deckAt, halfBreadthAt, zAt } from './hull-form.js';

/** @typedef {import('./hull-form.js').HullForm} HullForm */

/**
 * @typedef {object} CastleSpec
 * @property {string} name part name, e.g. 'aftcastle'
 * @property {number} from u where it starts (stern side)
 * @property {number} to u where it ends (bow side)
 * @property {number} height castle deck above the main deck, metres
 * @property {string[]} tags
 */

const STATIONS = 7;
const PAINT = ['hull', 'hull', 'rail', 'hull', 'deck', 'hull', 'rail', 'hull'];

/**
 * A closed castle section at u: walls flush with the hull's rail, a deck and a low rail.
 * @param {HullForm} form
 * @param {number} u
 * @param {number} height
 * @returns {import('../../src/kit/shapes2d.js').Outline}
 */
export function castleSection(form, u, height) {
  const w = halfBreadthAt(form, u) * form.tumblehome + 0.04;
  const r = Math.min(0.12, w * 0.3);
  const base = deckAt(form, u);
  const top = base + height;
  const railTop = top + form.bulwark * 0.8;
  return {
    kind: 'outline',
    closed: true,
    points: [[-w, base], [w, base], [w, railTop], [w - r, railTop], [w - r, top], [-(w - r), top], [-(w - r), railTop], [-w, railTop]],
  };
}

/**
 * @param {HullForm} form
 * @param {CastleSpec} spec
 * @returns {import('../../src/kit/part.js').Part}
 */
export function buildCastle(form, spec) {
  const stations = Array.from({ length: STATIONS }, (_, i) => {
    const u = spec.from + ((spec.to - spec.from) * i) / (STATIONS - 1);
    return { z: zAt(form, u), outline: castleSection(form, u, spec.height) };
  });
  return part(spec.name, [0, 0, 0], [loft(stations, (band) => (band < 0 ? 'hull' : PAINT[band]))], { tags: spec.tags });
}
