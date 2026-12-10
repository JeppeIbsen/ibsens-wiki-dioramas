// @ts-check
/**
 * Light presets as plain data: the sky, what only the sky pass draws, and how the sea looks
 * under that light. Colours are sRGB hex.
 */

/**
 * @typedef {object} LightPreset
 * @property {string} name
 * @property {import('../src/render/sky-uniforms.js').SkyLook} sky
 * @property {import('../src/render/sky.js').HeavensLook} heavens
 * @property {import('../src/render/ocean.js').SeaLook} sea
 * @property {{ sun: number, ambient: number }} lights intensities for lit objects (ships, figures)
 */

/**
 * Clear day with a few shallow cumulus. ocean-sky.md: sky.cloud; Not stated: "Sky colour by day
 * → plain mid blue", "Sea colour → deep blue by day".
 * @type {LightPreset}
 */
export const DAY = {
  name: 'day',
  sky: { zenith: '#4a7fc1', horizon: '#9fc1e2', haze: '#c9dbea', hazeHeight: 0.05, sunColour: '#fff4dc', sunHalo: 1 },
  heavens: { clouds: 0.6, cloudLight: '#ffffff', cloudShade: '#a9b7c8', stars: 0 },
  sea: { water: '#0b3555', scatter: '#1d6f80', foam: '#eef2f2', glintStrength: 8, glintPower: 700, hazeDistance: 16000 },
  lights: { sun: 2.6, ambient: 2 },
};

/**
 * Moonless night: stars and the North Star, near-black sea. ocean-sky.md: time.night,
 * sky.northstar; Not stated: no moon, "near-black blue at night", no clouds at night.
 * @type {LightPreset}
 */
export const NIGHT = {
  name: 'night',
  sky: { zenith: '#020409', horizon: '#0e1729', haze: '#141e33', hazeHeight: 0.04, sunColour: '#000000', sunHalo: 0 },
  heavens: { clouds: 0, cloudLight: '#000000', cloudShade: '#000000', stars: 1 },
  sea: { water: '#010409', scatter: '#000000', foam: '#2e3844', glintStrength: 0, glintPower: 100, hazeDistance: 30000 },
  lights: { sun: 0, ambient: 0.5 },
};
