// @ts-check
/**
 * Hull and rudder of a wooden ship, lofted from sections along a HullForm. Strakes are painted
 * in two browns with dark wales: neutral seams as texture (plan §5.2), not single planks.
 */
import { part } from '../../src/kit/part.js';
import { box, loft } from '../../src/kit/solids.js';
import { deckAt, halfBreadthAt, keelAt, stationSpacing, zAt } from './hull-form.js';

/** @typedef {import('./hull-form.js').HullForm} HullForm */
/** @typedef {import('../../src/kit/shapes2d.js').Vec2} Vec2 */

const STATIONS = 17;

/**
 * Paint per side band, from the keel up to the deck (the port side mirrors it).
 * Bands: three below the widest point, two wales and a strake, rail top, inner bulwark.
 */
const SIDE_BANDS = ['hull-low', 'hull-low', 'hull-low', 'wale', 'hull', 'hull-seam', 'rail', 'hull'];
const DECK_BAND = SIDE_BANDS.length;

/**
 * The starboard half of a section at u, from just above the keel up to the deck edge.
 * @param {HullForm} form
 * @param {number} u
 * @returns {Vec2[]}
 */
function starboardSection(form, u) {
  const b = halfBreadthAt(form, u);
  const keel = keelAt(form, u);
  const deck = deckAt(form, u);
  const h = deck - keel;
  const widest = keel + h * 0.62;
  const rail = Math.min(0.12, b * form.tumblehome * 0.3);
  const lean = (/** @type {number} */ f) => b * (1 - (1 - form.tumblehome) * f);
  return [
    [b * 0.3, keel + h * 0.05],
    [b * (0.55 + 0.35 * form.bilge), keel + h * 0.25],
    [b, widest],
    [lean(0.3), widest + (deck - widest) * 0.4],
    [lean(0.7), widest + (deck - widest) * 0.75],
    [b * form.tumblehome, deck + form.bulwark],
    [b * form.tumblehome - rail, deck + form.bulwark],
    [b * form.tumblehome - rail, deck],
  ];
}

/**
 * A closed, counter-clockwise hull section at u: keel, starboard side, deck, port side.
 * The point order is the same at every station, so the loft lines up.
 * @param {HullForm} form
 * @param {number} u
 * @returns {import('../../src/kit/shapes2d.js').Outline}
 */
export function hullSection(form, u) {
  const side = starboardSection(form, u);
  const port = side.map(([x, y]) => /** @type {Vec2} */ ([-x, y])).reverse();
  return { kind: 'outline', points: [[0, keelAt(form, u)], ...side, ...port], closed: true };
}

/**
 * Paint for a band of the hull loft: sides by SIDE_BANDS, mirrored to port; the deck between.
 * @param {number} band
 * @returns {string}
 */
function paintHullBand(band) {
  if (band < 0) return 'hull';
  if (band === DECK_BAND) return 'deck';
  return SIDE_BANDS[band < DECK_BAND ? band : 2 * DECK_BAND - band];
}

/**
 * A plain stern rudder hung on the sternpost; its joint turns it with the helm.
 * @param {HullForm} form
 * @returns {import('../../src/kit/part.js').Part}
 */
function buildRudder(form) {
  const bottom = keelAt(form, -1) - 0.2;
  const top = deckAt(form, -1) + form.bulwark * 0.5;
  const blade = box([0.2, top - bottom, 0.9], 'rail', [0, (top + bottom) / 2, 0.45]);
  return part('rudder', [0, 0, zAt(form, -1) - 0.1], [blade], { joint: 'rudder' });
}

/**
 * The hull: lofted sections from stern to bow, with its rudder.
 * @param {HullForm} form
 * @param {string[]} tags checklist ids the hull draws
 * @returns {import('../../src/kit/part.js').Part}
 */
export function buildHull(form, tags) {
  const stations = stationSpacing(STATIONS).map((u) => ({ z: zAt(form, u), outline: hullSection(form, u) }));
  return part('hull', [0, 0, 0], [loft(stations, paintHullBand), buildRudder(form)], { tags });
}
