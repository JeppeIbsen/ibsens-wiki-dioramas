// @ts-check
/**
 * Where people can stand on a ship: its deck levels (the main deck between the castles, and each
 * castle's deck) and posts on them: at the masts, along the rails, at the bow and stern, on open
 * deck, and behind mounted props such as the lombard. Read from a ship asset's form, castles,
 * masts and mounts. Ship frame: bow toward -z, starboard toward +x, metres.
 */
import { deckAt, halfBreadthAt, zAt } from './hull-form.js';

/** @typedef {import('./hull-form.js').HullForm} HullForm */

/**
 * @typedef {object} DeckLevel
 * @property {string} name 'main', or a castle's name
 * @property {number} from u at its stern end (-1 stern to 1 bow)
 * @property {number} to u at its bow end
 * @property {number} raise metres above the main deck
 */

/**
 * @typedef {object} Post a place to stand
 * @property {string} id unique on the ship
 * @property {string} level
 * @property {string} kind 'mast', 'rail', 'bow', 'stern', 'open', or a mounted prop's type
 * @property {number} x
 * @property {number} z
 * @property {number} faceDeg the way to face: 0 toward the bow, 90 toward starboard
 */

/**
 * @typedef {object} DeckPlan
 * @property {HullForm} form
 * @property {DeckLevel[]} levels
 * @property {Post[]} posts
 */

/** Metres from the bulwark's inner face to a standing figure's middle. */
const RAIL_CLEARANCE = 0.4;
/** The hull's ends are too narrow to stand in. */
const END_U = 0.9;
const RAIL_SPACING = 1.1;
const OPEN_SPACING = 1.4;
const MIN_HALF_WIDTH = 0.45;
/** Metres behind a mounted prop's pivot, inboard, where whoever works it stands. */
const MOUNT_STANDOFF = 1.1;

/**
 * The deck levels: the main deck between the castles, then each castle.
 * @param {{ castles: import('./castles.js').CastleSpec[] }} ship
 * @returns {DeckLevel[]}
 */
export function deckLevels(ship) {
  const aft = ship.castles.filter((c) => c.from < 0).reduce((u, c) => Math.max(u, c.to), -END_U);
  const fore = ship.castles.filter((c) => c.to > 0).reduce((u, c) => Math.min(u, c.from), END_U);
  const castles = ship.castles.map((c) => ({ name: c.name, from: Math.max(c.from, -END_U), to: Math.min(c.to, END_U), raise: c.height }));
  return [{ name: 'main', from: aft, to: fore, raise: 0 }, ...castles];
}

/**
 * Half the width people can use at u: inside the bulwark, less a clearance.
 * @param {HullForm} form
 * @param {number} u
 */
export function standingHalfWidth(form, u) {
  return halfBreadthAt(form, u) * form.tumblehome - 0.12 - RAIL_CLEARANCE;
}

/**
 * u at a z in the ship frame.
 * @param {HullForm} form
 * @param {number} z
 */
export function uAt(form, z) {
  return (-2 * z) / form.length;
}

/**
 * Height of a level's deck at z.
 * @param {DeckPlan} plan
 * @param {string} levelName
 * @param {number} z
 */
export function standHeight(plan, levelName, z) {
  const level = plan.levels.find((l) => l.name === levelName) ?? plan.levels[0];
  return deckAt(plan.form, uAt(plan.form, z)) + level.raise;
}

/**
 * Whether a point is on a level's walkable deck.
 * @param {DeckPlan} plan
 * @param {DeckLevel} level
 * @param {number} x
 * @param {number} z
 */
export function onLevel(plan, level, x, z) {
  const u = uAt(plan.form, z);
  return u >= level.from && u <= level.to && Math.abs(x) <= standingHalfWidth(plan.form, u) + 1e-9;
}

/**
 * u values from one end of a level to the other, about `spacing` metres apart, ends inset.
 * @param {HullForm} form
 * @param {DeckLevel} level
 * @param {number} spacing metres
 */
function stationsAlong(form, level, spacing) {
  const inset = 0.35 / (form.length / 2);
  const [a, b] = [level.from + inset, level.to - inset];
  const n = Math.max(1, Math.round(((b - a) * form.length) / 2 / spacing));
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

/**
 * Posts along both rails of a level, facing outboard.
 * @param {HullForm} form
 * @param {DeckLevel} level
 * @returns {Post[]}
 */
function railPosts(form, level) {
  return stationsAlong(form, level, RAIL_SPACING).flatMap((u, i) => {
    const w = standingHalfWidth(form, u);
    if (w < MIN_HALF_WIDTH) return [];
    return [1, -1].map((side) => ({ id: `${level.name}-rail-${side > 0 ? 's' : 'p'}${i}`, level: level.name, kind: 'rail', x: side * w, z: zAt(form, u), faceDeg: side > 0 ? 90 : 270 }));
  });
}

/**
 * Posts on open deck: a row down the middle and one each side, clear of the masts.
 * @param {HullForm} form
 * @param {DeckLevel} level
 * @param {number[]} mastZ
 * @returns {Post[]}
 */
function openPosts(form, level, mastZ) {
  return stationsAlong(form, level, OPEN_SPACING).flatMap((u, i) => {
    const w = standingHalfWidth(form, u);
    const z = zAt(form, u);
    if (w < MIN_HALF_WIDTH || mastZ.some((m) => Math.abs(m - z) < 0.7)) return [];
    return [-0.5, 0, 0.5].map((f, k) => ({ id: `${level.name}-open-${i}-${k}`, level: level.name, kind: 'open', x: f * w, z, faceDeg: 0 }));
  });
}

/**
 * Two posts beside each mast, either side, just aft of it if the deck goes on there, else just
 * forward; facing the mast's ropes.
 * @param {HullForm} form
 * @param {DeckLevel[]} levels
 * @param {{ name: string, u: number }[]} masts
 * @returns {Post[]}
 */
function mastPosts(form, levels, masts) {
  return masts.flatMap((mast) => {
    const level = levels.slice().reverse().find((l) => mast.u >= l.from && mast.u <= l.to);
    if (!level) return [];
    const shift = 0.7 / (form.length / 2);
    const u = mast.u - shift >= level.from + shift * 0.5 ? mast.u - shift : mast.u + shift;
    const x = Math.min(0.8, standingHalfWidth(form, u));
    const faceDeg = u < mast.u ? 0 : 180;
    return [1, -1].map((side) => ({ id: `${mast.name}-mast-${side > 0 ? 's' : 'p'}`, level: level.name, kind: 'mast', x: side * x, z: zAt(form, u), faceDeg }));
  });
}

/**
 * The foremost and aftmost posts on the middle line, both facing ahead.
 * @param {HullForm} form
 * @param {DeckLevel[]} levels
 * @returns {Post[]}
 */
function endPosts(form, levels) {
  const bow = levels.reduce((a, b) => (b.to > a.to ? b : a));
  const stern = levels.reduce((a, b) => (b.from < a.from ? b : a));
  const inset = 0.6 / (form.length / 2);
  return [
    { id: 'bow', level: bow.name, kind: 'bow', x: 0, z: zAt(form, bow.to - inset), faceDeg: 0 },
    { id: 'stern', level: stern.name, kind: 'stern', x: 0, z: zAt(form, stern.from + inset * 1.5), faceDeg: 0 },
  ];
}

/**
 * A post behind each prop mounted at the rail (ship.js mountOnRail), facing outboard, on the deck
 * the prop stands on (a castle's, if it is on one).
 * @param {import('../../src/kit/part.js').Part} root
 * @param {HullForm} form
 * @param {DeckLevel[]} levels main first
 * @returns {Post[]}
 */
function mountPosts(root, form, levels) {
  return root.children.flatMap((child) => {
    if (child.kind !== 'part' || !child.name.endsWith('-mount')) return [];
    const side = child.at[0] >= 0 ? 1 : -1;
    const type = child.name.slice(0, -'-mount'.length);
    const u = uAt(form, child.at[2]);
    const level = levels.slice(1).find((l) => u >= l.from && u <= l.to) ?? levels[0];
    return [{ id: child.name, level: level.name, kind: type, x: child.at[0] - side * MOUNT_STANDOFF, z: child.at[2], faceDeg: side > 0 ? 90 : 270 }];
  });
}

/**
 * Plans a ship's decks.
 * @param {import('./ship.js').ShipAsset} ship
 * @returns {DeckPlan}
 */
export function planDeck(ship) {
  const levels = deckLevels(ship);
  const mastZ = ship.masts.map((m) => zAt(ship.form, m.u));
  const posts = [
    ...endPosts(ship.form, levels), ...mountPosts(ship.root, ship.form, levels), ...mastPosts(ship.form, levels, ship.masts),
    ...levels.flatMap((l) => [...railPosts(ship.form, l), ...openPosts(ship.form, l, mastZ)]),
  ];
  return { form: ship.form, levels, posts };
}
