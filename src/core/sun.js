// @ts-check
/**
 * Where the sun stands, from the day of the year, local solar time and latitude. A simple model
 * (no equation of time, no refraction): good to about a degree, which is plenty for a diorama.
 */
import { DEG, directionFromBearing } from './compass.js';

/**
 * @typedef {object} SunTime
 * @property {number} dayOfYear 1 = 1 January (Gregorian)
 * @property {number} hour local solar time, 12 = noon
 * @property {number} latitudeDeg north positive
 */

/**
 * Solar declination in degrees.
 * @param {number} dayOfYear
 * @returns {number}
 */
export function solarDeclination(dayOfYear) {
  return -23.44 * Math.cos((2 * Math.PI / 365) * (dayOfYear + 10));
}

/**
 * Sun elevation above the horizon and compass bearing.
 * @param {SunTime} time
 * @returns {{ elevationDeg: number, bearingDeg: number }}
 */
export function sunPosition(time) {
  const lat = time.latitudeDeg * DEG;
  const dec = solarDeclination(time.dayOfYear) * DEG;
  const hourAngle = (time.hour - 12) * 15 * DEG;
  const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const fromSouth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat));
  return { elevationDeg: Math.asin(sinEl) / DEG, bearingDeg: (fromSouth / DEG + 180 + 360) % 360 };
}

/**
 * Unit vector toward the sun (below the horizon at night).
 * @param {SunTime} time
 * @returns {{ x: number, y: number, z: number }}
 */
export function sunDirection(time) {
  const { elevationDeg, bearingDeg } = sunPosition(time);
  return directionFromBearing(bearingDeg, elevationDeg);
}

/**
 * Unit vector toward the North Star: due north, as high as the observer's latitude.
 * @param {number} latitudeDeg
 * @returns {{ x: number, y: number, z: number }}
 */
export function northStarDirection(latitudeDeg) {
  return directionFromBearing(0, latitudeDeg);
}
