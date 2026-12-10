// @ts-check
/**
 * The curved Earth, as far as a diorama needs it.
 */

export const EARTH_RADIUS = 6371000;

/**
 * Distance along the sea to the horizon for an eye at a height above it.
 * @param {number} eyeHeight metres; at least 0.5 m is assumed
 * @returns {number} metres
 */
export function horizonDistance(eyeHeight) {
  const h = Math.max(eyeHeight, 0.5);
  return Math.sqrt(2 * EARTH_RADIUS * h + h * h);
}

/**
 * How far the sea surface drops below the tangent plane at a distance.
 * @param {number} distance metres
 * @returns {number} metres
 */
export function curvatureDrop(distance) {
  return (distance * distance) / (2 * EARTH_RADIUS);
}
