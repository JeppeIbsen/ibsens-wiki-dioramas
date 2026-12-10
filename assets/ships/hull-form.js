// @ts-check
/**
 * The shape of a wooden hull as numbers along its length. u runs from -1 at the stern to +1 at
 * the bow; the model has its bow toward -z, starboard toward +x, y = 0 at the waterline.
 * Pure: hull.js, castles.js and rig.js read heights and breadths from here.
 */

/**
 * @typedef {object} HullForm
 * @property {number} length deck length, metres
 * @property {number} beam greatest breadth, metres
 * @property {number} draft keel depth below the waterline amidships
 * @property {number} freeboard deck height above the waterline amidships
 * @property {number} sheer how far the deck rises toward bow and stern
 * @property {number} keelRise how far the keel rises at the ends (rakes the stem and sternpost)
 * @property {number} bowFullness exponent: higher keeps the bow broad longer (bluffer)
 * @property {number} sternFullness exponent: higher keeps the stern broad longer (rounder)
 * @property {number} tumblehome rail breadth as a fraction of the greatest breadth
 * @property {number} bilge 0-1: how full the bottom is (higher is boxier)
 * @property {number} bulwark rail height above the deck
 */

/**
 * Where along z a point u lies.
 * @param {HullForm} form
 * @param {number} u
 */
export function zAt(form, u) {
  return (-u * form.length) / 2;
}

/**
 * Half the breadth at u: rounded at both ends, fuller where the exponent is higher.
 * @param {HullForm} form
 * @param {number} u
 */
export function halfBreadthAt(form, u) {
  const p = u > 0 ? form.bowFullness : form.sternFullness;
  const a = Math.min(1, Math.abs(u));
  return (form.beam / 2) * Math.sqrt(Math.max(0, 1 - a ** p));
}

/**
 * Deck height at u, rising toward the ends.
 * @param {HullForm} form
 * @param {number} u
 */
export function deckAt(form, u) {
  return form.freeboard + form.sheer * u * u;
}

/**
 * Keel height at u (negative below the waterline); it rises over the last part of each end.
 * @param {HullForm} form
 * @param {number} u
 */
export function keelAt(form, u) {
  const s = Math.min(1, Math.max(0, (Math.abs(u) - 0.5) / 0.5));
  return -form.draft + form.keelRise * s * s;
}

/**
 * Stations from stern to bow, closer together at the ends where the shape bends most.
 * @param {number} count
 * @returns {number[]} u values from -1 to 1
 */
export function stationSpacing(count) {
  return Array.from({ length: count }, (_, i) => -Math.cos((Math.PI * i) / (count - 1)));
}

/**
 * A point on the hull's rail (top of the bulwark) at u, on one side.
 * @param {HullForm} form
 * @param {number} u
 * @param {1 | -1} side +1 starboard, -1 port
 * @returns {[number, number, number]}
 */
export function railPoint(form, u, side) {
  return [side * halfBreadthAt(form, u) * form.tumblehome, deckAt(form, u) + form.bulwark, zAt(form, u)];
}
