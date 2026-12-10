// @ts-check
/**
 * Compass bearings and world axes. World: metres, y up, +x east, -z north (so +z is south).
 * A bearing is in degrees clockwise from north: 0 north, 90 east, 180 south, 270 west.
 */

export const DEG = Math.PI / 180;

/**
 * Unit vector on the sea plane pointing along a bearing.
 * @param {number} bearingDeg
 * @returns {{ x: number, z: number }}
 */
export function vectorFromBearing(bearingDeg) {
  return { x: Math.sin(bearingDeg * DEG), z: -Math.cos(bearingDeg * DEG) };
}

/**
 * Bearing of a vector on the sea plane, in [0, 360).
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function bearingFromVector(x, z) {
  const deg = Math.atan2(x, -z) / DEG;
  return (deg + 360) % 360;
}

/**
 * The bearing a wind or wave travels toward, given the bearing it comes from.
 * @param {number} fromDeg
 * @returns {number}
 */
export function towardFrom(fromDeg) {
  return (fromDeg + 180) % 360;
}

/**
 * Unit vector toward a bearing and an elevation above the horizon.
 * @param {number} bearingDeg
 * @param {number} elevationDeg
 * @returns {{ x: number, y: number, z: number }}
 */
export function directionFromBearing(bearingDeg, elevationDeg) {
  const flat = vectorFromBearing(bearingDeg);
  const c = Math.cos(elevationDeg * DEG);
  return { x: flat.x * c, y: Math.sin(elevationDeg * DEG), z: flat.z * c };
}
