// @ts-check
/**
 * Named colours (sRGB hex) for every asset. Builders use names; render/compile.js looks them up.
 * Hull, sail and gun colours are neutral choices from the checklists' "Not stated" lists
 * (dark brown wood, off-white sails, dark iron). Heraldic colours draw the flags in fleet-1492.
 */

/** @type {Readonly<Record<string, string>>} */
export const PALETTE = Object.freeze({
  'hull': '#4a3222',
  'hull-seam': '#3f2a1c',
  'hull-low': '#3a2a1e',
  'wale': '#2a1c13',
  'deck': '#7a5c3e',
  'rail': '#33231a',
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
