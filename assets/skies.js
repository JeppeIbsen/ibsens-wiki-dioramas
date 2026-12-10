// @ts-check
/**
 * Light presets as plain data: the sky and how the sea looks under it. Colours are sRGB hex.
 */

/**
 * @typedef {object} LightPreset
 * @property {string} name
 * @property {import('../src/render/sky-uniforms.js').SkyLook} sky
 * @property {import('../src/render/ocean.js').SeaLook} sea
 */

/**
 * Clear day. ocean-sky.md, Not stated: "Sky colour by day → plain mid blue",
 * "Sea colour → deep blue by day".
 * @type {LightPreset}
 */
export const DAY = {
  name: 'day',
  sky: { zenith: '#4a7fc1', horizon: '#9fc1e2', haze: '#c9dbea', hazeHeight: 0.05, sunColour: '#fff4dc', sunHalo: 1 },
  sea: { water: '#0b3555', scatter: '#1d6f80', foam: '#eef2f2', glintStrength: 8, glintPower: 700, hazeDistance: 16000 },
};
