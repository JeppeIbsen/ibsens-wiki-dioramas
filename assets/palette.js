// @ts-check
/**
 * Named colours (sRGB hex) for every asset. Builders use names; render/compile.js looks them up.
 * Hull, sail and gun colours are neutral choices from the checklists' "Not stated" lists
 * (dark brown wood, off-white sails, dark iron). Heraldic colours draw the flags in fleet-1492.
 * Crew colours follow crew-1492's Not stated: one shared skin, muted earth-tone garments.
 * Bird colours are birds.md's: curlew brown above, light brown below; plover grey-brown.
 * Artefacts are dark and the far light warm yellow (ocean-sky: "small dark objects", "candle").
 * Effects: pale powder smoke, a warm flash, white spray, dark ink on a paper-coloured halo.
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
  'skin-crew': '#c09070',
  'garment-linen': '#ddd0ac',
  'garment-ochre': '#c29444',
  'garment-russet': '#a34f33',
  'garment-grey': '#8f8672',
  'garment-tan': '#a98058',
  'hose': '#382d24',
  'curlew-back': '#6a4e36',
  'curlew-belly': '#a98a64',
  'plover-back': '#6b6458',
  'plover-belly': '#a49e90',
  'artefact': '#2b2620',
  'artefact-wet': '#3b3229',
  'candle': '#ffc766',
  'smoke': '#d6d3ca',
  'flash': '#ffd98a',
  'spray': '#eef4f6',
  'ink': '#24180e',
  'ink-halo': '#efe4c8',
});
