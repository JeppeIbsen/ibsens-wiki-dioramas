// @ts-check
/**
 * A ship's wake as a ribbon of foam: points dropped behind the stern, which widen and fade as
 * they age. Pure: render/wake.js lays the ribbon on the sea.
 */
import { vectorFromBearing } from './compass.js';

/**
 * @typedef {object} Wake
 * @property {{ x: number, z: number, t: number }[]} points oldest first
 * @property {number} maxAge seconds a point lives
 * @property {number} spacing metres between points
 */

/**
 * @typedef {object} WakeLook
 * @property {number} startWidth metres at the stern
 * @property {number} spread metres of extra width per second of age
 */

/**
 * @param {number} [maxAge]
 * @param {number} [spacing]
 * @returns {Wake}
 */
export function createWake(maxAge = 40, spacing = 2) {
  return { points: [], maxAge, spacing };
}

/**
 * Drops a point if the stern has moved far enough, and forgets points that are too old.
 * @param {Wake} wake
 * @param {{ x: number, z: number }} stern
 * @param {number} t seconds
 * @returns {Wake}
 */
export function recordWake(wake, stern, t) {
  const kept = wake.points.filter((p) => t - p.t <= wake.maxAge);
  const last = kept[kept.length - 1];
  if (!last || Math.hypot(stern.x - last.x, stern.z - last.z) >= wake.spacing) kept.push({ x: stern.x, z: stern.z, t });
  return { ...wake, points: kept };
}

/**
 * @typedef {object} WakeEdge one cross-section of the ribbon
 * @property {number} lx left edge
 * @property {number} lz
 * @property {number} rx right edge
 * @property {number} rz
 * @property {number} fade 0-1, 1 at the stern
 * @property {number} along metres from the newest point
 */

/**
 * The ribbon's cross-sections, oldest first, ending at the current stern.
 * @param {Wake} wake
 * @param {{ x: number, z: number }} stern
 * @param {number} t
 * @param {WakeLook} look
 * @returns {WakeEdge[]}
 */
export function wakeRibbon(wake, stern, t, look) {
  const pts = wake.points.map((p) => ({ x: p.x, z: p.z, age: t - p.t }));
  const last = pts[pts.length - 1];
  if (last && Math.hypot(stern.x - last.x, stern.z - last.z) < 1e-6) pts.pop();
  pts.push({ x: stern.x, z: stern.z, age: 0 });
  if (pts.length < 2) return [];
  let along = 0;
  /** @type {WakeEdge[]} */
  const edges = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const half = (look.startWidth + look.spread * pts[i].age) / 2;
    const [nx, nz] = [-(b.z - a.z) / len, (b.x - a.x) / len];
    if (i < pts.length - 1) along += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    const fade = Math.max(0, 1 - pts[i].age / wake.maxAge) ** 2;
    edges.unshift({ lx: pts[i].x + nx * half, lz: pts[i].z + nz * half, rx: pts[i].x - nx * half, rz: pts[i].z - nz * half, fade, along });
  }
  return edges;
}

/**
 * Foam hugging the hull: two cross-sections after the stern, at midships (a little wider than
 * the beam, so only a rim shows outside the hull) and at the bow.
 * @param {{ x: number, z: number, headingDeg: number }} place
 * @param {{ length: number, beam: number }} hull
 * @returns {WakeEdge[]}
 */
export function hullFoamEdges(place, hull) {
  const ahead = vectorFromBearing(place.headingDeg);
  const right = { x: -ahead.z, z: ahead.x };
  /** @type {[number, number][]} */
  const stations = [[0, hull.beam / 2 + 0.35], [hull.length / 2, 0.4]];
  return stations.map(([forward, half]) => {
    const cx = place.x + ahead.x * forward;
    const cz = place.z + ahead.z * forward;
    return { lx: cx - right.x * half, lz: cz - right.z * half, rx: cx + right.x * half, rz: cz + right.z * half, fade: 1, along: -forward };
  });
}
