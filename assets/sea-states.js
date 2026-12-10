// @ts-check
/**
 * Sea states as plain data, reusable across articles. Heights are significant wave heights
 * (what a sailor would call the wave height); directions are bearings the waves come from.
 */

/**
 * @typedef {object} SeaState
 * @property {string} name
 * @property {{ fromDeg: number, speed: number }} wind speed in metres per second
 * @property {import('../src/core/waves.js').WaveSystem[]} systems waves that move floating things
 * @property {import('../src/core/waves.js').WaveSystem[]} ripples short waves that only shade the surface
 * @property {number} seed
 * @property {number} foam whitecap coverage, 0-1
 */

/**
 * Moderate north-east trade wind (Beaufort 4): a wind sea of about 1.2 m on a long, low swell.
 * ocean-sky.md: wind.dir, wind.steady, weather.calm; the height is a neutral choice (Not stated).
 * @type {SeaState}
 */
export const TRADE = {
  name: 'trade',
  wind: { fromDeg: 45, speed: 7 },
  systems: [
    { fromDeg: 45, height: 1.2, wavelength: 38, count: 7, spreadDeg: 40 },
    { fromDeg: 65, height: 0.7, wavelength: 140, count: 2, spreadDeg: 8, minFactor: 0.85, maxFactor: 1.2 },
  ],
  ripples: [{ fromDeg: 45, height: 0.05, wavelength: 5, count: 6, spreadDeg: 75, minFactor: 0.5, maxFactor: 2 }],
  seed: 1492,
  foam: 0.35,
};

/**
 * Light air (Beaufort 1-2): a long, low swell with small ripples and no whitecaps. Not for the
 * crossing (ocean-sky.md: weather.calm, the fleet was never becalmed), but reusable elsewhere.
 * @type {SeaState}
 */
export const CALM = {
  name: 'calm',
  wind: { fromDeg: 45, speed: 2 },
  systems: [
    { fromDeg: 60, height: 0.5, wavelength: 120, count: 2, spreadDeg: 10, minFactor: 0.85, maxFactor: 1.2 },
    { fromDeg: 45, height: 0.2, wavelength: 9, count: 5, spreadDeg: 50 },
  ],
  ripples: [{ fromDeg: 45, height: 0.02, wavelength: 3, count: 6, spreadDeg: 80, minFactor: 0.5, maxFactor: 2 }],
  seed: 1493,
  foam: 0,
};
