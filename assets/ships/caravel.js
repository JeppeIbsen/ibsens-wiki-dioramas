// @ts-check
/**
 * The caravel type (checklist caravel.md): a slim, round-bottomed decked hull with two to four
 * masts. Rigs: 'latina' (lateen on every mast), 'square' (square on every mast), 'redonda'
 * (square foremast, three lateen masts, low fore and aft castles), or 'mixed' with sails given
 * per mast. Proportions not given by a source are neutral choices.
 */
import { buildShip, placeMasts } from './ship.js';

/** @typedef {import('./rig.js').SailKind} SailKind */
/** @typedef {import('./ship.js').MastPlace} MastPlace */
/** @typedef {'latina' | 'square' | 'redonda' | 'mixed'} CaravelRig */

/**
 * @typedef {object} CaravelSettings
 * @property {number} [deck] deck length, metres
 * @property {number} [beam] metres
 * @property {2 | 3 | 4} [masts]
 * @property {CaravelRig} [rig]
 * @property {SailKind[]} [sails] one per mast, bow first; needed for 'mixed'
 * @property {number} [crew] people aboard; figures come in M3
 */

/** @type {Readonly<Record<number, MastPlace[]>>} */
const MAST_TABLES = {
  2: [
    { name: 'main', u: 0.22, height: 0.8, squareYard: 1.9 },
    { name: 'mizzen', u: -0.45, height: 0.6, squareYard: 1.3 },
  ],
  3: [
    { name: 'fore', u: 0.56, height: 0.66, squareYard: 1.6 },
    { name: 'main', u: 0.08, height: 0.82, squareYard: 1.9 },
    { name: 'mizzen', u: -0.5, height: 0.56, squareYard: 1.3 },
  ],
  4: [
    { name: 'fore', u: 0.64, height: 0.62, squareYard: 1.6 },
    { name: 'main', u: 0.22, height: 0.8, squareYard: 1.9 },
    { name: 'mizzen', u: -0.24, height: 0.58, squareYard: 1.3 },
    { name: 'bonaventure', u: -0.64, height: 0.46, squareYard: 1 },
  ],
};

/**
 * The sail on each mast for a rig.
 * @param {CaravelRig} rig
 * @param {number} masts
 * @param {SailKind[] | undefined} given
 * @returns {SailKind[]}
 */
export function caravelSails(rig, masts, given) {
  if (rig === 'mixed') {
    if (!given) throw new Error("caravel rig 'mixed' needs sails, one per mast");
    return given;
  }
  if (rig === 'redonda') return ['square', ...Array.from({ length: masts - 1 }, () => /** @type {SailKind} */ ('lateen'))];
  return Array.from({ length: masts }, () => (rig === 'latina' ? 'lateen' : 'square'));
}

/**
 * Checklist ids a rig's sails draw.
 * @param {CaravelRig} rig
 * @returns {(place: MastPlace, sail: SailKind) => { sailTags: string[], topTags: string[] }}
 */
function caravelSailTags(rig) {
  return (place) => {
    if (rig === 'latina') return { sailTags: ['sails.latina'], topTags: [] };
    if (rig === 'redonda') return { sailTags: [place.name === 'fore' ? 'redonda.foremast' : 'redonda.others', 'sails.mixed'], topTags: [] };
    return { sailTags: rig === 'mixed' ? ['sails.mixed'] : [], topTags: [] };
  };
}

/**
 * Castles: a low aft deck on every caravel; the redonda adds a forecastle, both lower than a
 * carrack's.
 * @param {CaravelRig} rig
 * @param {number} deck
 * @returns {import('./castles.js').CastleSpec[]}
 */
function caravelCastles(rig, deck) {
  if (rig !== 'redonda') return [{ name: 'aftcastle', from: -1, to: -0.62, height: 0.07 * deck, tags: [] }];
  return [
    { name: 'aftcastle', from: -1, to: -0.55, height: 0.085 * deck, tags: ['redonda.castles'] },
    { name: 'forecastle', from: 0.68, to: 1, height: 0.07 * deck, tags: ['redonda.castles'] },
  ];
}

/**
 * Builds a caravel.
 * @param {CaravelSettings} [given]
 * @returns {import('./ship.js').ShipAsset}
 */
export function caravel(given = {}) {
  const deck = given.deck ?? 15;
  const beam = given.beam ?? 5;
  const rig = given.rig ?? 'latina';
  const masts = given.masts ?? (rig === 'redonda' ? 4 : 3);
  const sails = caravelSails(rig, masts, given.sails);
  const settings = { type: 'caravel', deck, beam, masts, rig, sails, crew: given.crew ?? 0 };
  const form = {
    length: deck, beam, draft: 0.1 * deck, freeboard: 0.068 * deck, sheer: 0.035 * deck, keelRise: 0.08 * deck,
    bowFullness: 1.8, sternFullness: 2.6, tumblehome: 0.92, bilge: 0.55, bulwark: 0.8,
  };
  return buildShip({
    type: 'caravel', settings, form,
    hullTags: ['hull.shape', 'hull.frame', 'hull.length', 'deck'],
    castles: caravelCastles(rig, deck),
    masts: placeMasts(MAST_TABLES[masts], form, sails, caravelSailTags(rig)),
    mastTags: ['masts.count'],
    bowsprit: { length: 0.22 * deck, angleDeg: 18, spritsail: null, tags: [] },
  });
}
