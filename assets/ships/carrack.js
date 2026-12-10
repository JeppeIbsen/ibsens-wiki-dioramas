// @ts-check
/**
 * The carrack type (checklist carrack.md): a deep, rounded hull with a high aftcastle and a
 * forecastle; square sails with topsails on the fore and main masts, a lateen mizzen, and a
 * spritsail under the bowsprit. Proportions not given by a source are neutral choices.
 */
import { buildShip, placeMasts } from './ship.js';

/** @typedef {import('./rig.js').SailKind} SailKind */
/** @typedef {import('./ship.js').MastPlace} MastPlace */

/**
 * @typedef {object} CarrackSettings
 * @property {number} [deck] deck length, metres
 * @property {number} [beam] metres
 * @property {3 | 4} [masts] carrack: "three- or four-masted"
 * @property {SailKind[]} [sails] one per mast, bow first
 * @property {boolean} [spritsail]
 * @property {number} [crew] people aboard; figures come in M3
 */

/** @type {Readonly<Record<number, MastPlace[]>>} */
const MAST_TABLES = {
  3: [
    { name: 'fore', u: 0.66, height: 0.66, squareYard: 1.7 },
    { name: 'main', u: 0.06, height: 0.92, squareYard: 2.1 },
    { name: 'mizzen', u: -0.58, height: 0.5, squareYard: 1.2 },
  ],
  4: [
    { name: 'fore', u: 0.68, height: 0.64, squareYard: 1.7 },
    { name: 'main', u: 0.1, height: 0.92, squareYard: 2.1 },
    { name: 'mizzen', u: -0.45, height: 0.52, squareYard: 1.2 },
    { name: 'bonaventure', u: -0.78, height: 0.4, squareYard: 1 },
  ],
};

/** carrack: "square-rigged on the foremast and mainmast and lateen-rigged on the mizzenmast". */
const DEFAULT_SAILS = /** @type {Readonly<Record<number, SailKind[]>>} */ ({
  3: ['square+top', 'square+top', 'lateen'],
  4: ['square+top', 'square+top', 'lateen', 'lateen'],
});

/**
 * Checklist ids for a mast's sails: sails.fore, sails.main, sails.mizzen, and sails.top.
 * @param {MastPlace} place
 * @param {SailKind} sail
 */
function carrackSailTags(place, sail) {
  const own = ['fore', 'main', 'mizzen'].includes(place.name) ? [`sails.${place.name}`] : [];
  return { sailTags: own, topTags: sail === 'square+top' ? ['sails.top'] : [] };
}

/**
 * Builds a carrack.
 * @param {CarrackSettings} [given]
 * @returns {import('./ship.js').ShipAsset}
 */
export function carrack(given = {}) {
  const deck = given.deck ?? 19;
  const beam = given.beam ?? 6;
  const masts = given.masts ?? 3;
  const sails = given.sails ?? DEFAULT_SAILS[masts];
  const settings = { type: 'carrack', deck, beam, masts, sails, spritsail: given.spritsail ?? true, crew: given.crew ?? 0 };
  const form = {
    length: deck, beam, draft: 0.11 * deck, freeboard: 0.075 * deck, sheer: 0.05 * deck, keelRise: 0.09 * deck,
    bowFullness: 2.2, sternFullness: 3.2, tumblehome: 0.86, bilge: 0.85, bulwark: 0.9,
  };
  return buildShip({
    type: 'carrack', settings, form,
    hullTags: ['hull.shape', 'hull.stern'],
    castles: [
      { name: 'aftcastle', from: -1, to: -0.5, height: 0.12 * deck, tags: ['castle.aft'] },
      { name: 'forecastle', from: 0.62, to: 1, height: 0.1 * deck, tags: ['castle.fore'] },
    ],
    masts: placeMasts(MAST_TABLES[masts], form, sails, carrackSailTags),
    mastTags: ['masts.count'],
    bowsprit: {
      length: 0.38 * deck, angleDeg: 24, tags: ['bowsprit'],
      spritsail: settings.spritsail ? { width: 0.9 * beam, drop: 0.16 * deck, tags: ['sails.sprit'] } : null,
    },
  });
}
