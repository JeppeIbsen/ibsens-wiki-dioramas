// @ts-check
/**
 * Named colours (sRGB hex) for every asset. Builders use names; render/compile.js looks them up.
 * Hull, sail and gun colours are neutral choices from the checklists' "Not stated" lists
 * (dark brown wood, off-white sails, dark iron). Heraldic colours draw the flags in fleet-1492.
 */

/** @type {Readonly<Record<string, string>>} */
export const PALETTE = Object.freeze({
  'hull': '#5c3f2a',
  'hull-seam': '#4f3524',
  'hull-low': '#46321f',
  'wale': '#30211a',
  'deck': '#7a5c3e',
  'rail': '#3c291d',
  'spar': '#5e4430',
  'sail': '#e6dcc6',
  'rope': '#3a3128',
  'iron': '#2a2a2c',
  'mount': '#5a3d26',
  'flag-white': '#ece6d6',
  'heraldic-green': '#2f6b3a',
  'heraldic-red': '#b3262a',
  'heraldic-gold': '#d8a62a',
});
