// @ts-check
/**
 * 3D primitives of the shape kit. Each returns plain data: triangles with one palette colour
 * name per triangle (a Solid), or one-pixel lines such as ropes (Strands). Cloth carries, per
 * vertex, the direction it billows and how free it is, for the sail and flag shader.
 */
import { signedArea2 } from './shapes2d.js';

/** @typedef {import('./shapes2d.js').Vec2} Vec2 */
/** @typedef {import('./shapes2d.js').Outline} Outline */
/** @typedef {import('./part.js').Vec3} Vec3 */

/**
 * @typedef {object} Solid
 * @property {'solid'} kind
 * @property {number[]} positions x, y, z per vertex; three vertices per triangle
 * @property {string[]} colours palette name per triangle
 * @property {number[] | null} cloth per vertex: billow direction x, y, z and freedom 0-1; null if rigid
 */

/**
 * @typedef {object} Strands thin lines drawn one pixel wide, whatever the distance
 * @property {'strands'} kind
 * @property {number[]} positions x, y, z per end; two ends per segment
 * @property {string} colour palette name
 */

/** @typedef {{ z: number, outline: Outline }} Station */
/** @typedef {string | ((band: number, gap: number) => string)} Paint a name, or one per side band and station gap */

/**
 * Splits a counter-clockwise simple polygon into triangles by ear clipping.
 * @param {Vec2[]} points
 * @returns {[number, number, number][]} index triples, counter-clockwise
 */
export function triangulate(points) {
  const left = points.map((_, i) => i);
  /** @type {[number, number, number][]} */
  const out = [];
  let guard = 0;
  while (left.length > 3 && guard++ < 10000) {
    const ear = left.findIndex((_, k) => isEar(points, left, k));
    if (ear < 0) break;
    out.push([left[(ear + left.length - 1) % left.length], left[ear], left[(ear + 1) % left.length]]);
    left.splice(ear, 1);
  }
  if (left.length === 3) out.push([left[0], left[1], left[2]]);
  return out;
}

/**
 * Whether the corner at left[k] is convex and holds no other remaining point.
 * @param {Vec2[]} points
 * @param {number[]} left
 * @param {number} k
 */
function isEar(points, left, k) {
  const n = left.length;
  const a = points[left[(k + n - 1) % n]];
  const b = points[left[k]];
  const c = points[left[(k + 1) % n]];
  if (signedArea2([a, b, c]) <= 1e-12) return false;
  return left.every((i, j) => j === k || j === (k + 1) % n || j === (k + n - 1) % n || !insideTriangle(points[i], a, b, c));
}

/**
 * @param {Vec2} p
 * @param {Vec2} a
 * @param {Vec2} b
 * @param {Vec2} c
 */
function insideTriangle(p, a, b, c) {
  return signedArea2([a, b, p]) >= 0 && signedArea2([b, c, p]) >= 0 && signedArea2([c, a, p]) >= 0;
}

/**
 * @param {Paint} paint
 * @param {number} band
 * @param {number} gap
 */
function paintAt(paint, band, gap) {
  return typeof paint === 'string' ? paint : paint(band, gap);
}

/**
 * Adds the side quads between two stations, two triangles each, facing outward.
 * @param {Solid} solid
 * @param {Station} s0
 * @param {Station} s1
 * @param {number} gap
 * @param {Paint} paint
 */
function addLoftSides(solid, s0, s1, gap, paint) {
  const n = s0.outline.points.length;
  const flip = s1.z < s0.z;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a0, a1, b0, b1] = [[...s0.outline.points[i], s0.z], [...s0.outline.points[j], s0.z], [...s1.outline.points[i], s1.z], [...s1.outline.points[j], s1.z]];
    const tris = flip ? [[a0, b1, a1], [a0, b0, b1]] : [[a0, a1, b1], [a0, b1, b0]];
    for (const tri of tris) solid.positions.push(...tri.flat());
    solid.colours.push(paintAt(paint, i, gap), paintAt(paint, i, gap));
  }
}

/**
 * Adds a flat cap over a station, facing +z or -z.
 * @param {Solid} solid
 * @param {Station} station
 * @param {boolean} facingPlusZ
 * @param {string} colour
 */
function addCap(solid, station, facingPlusZ, colour) {
  const pts = station.outline.points;
  for (const [a, b, c] of triangulate(pts)) {
    const order = facingPlusZ ? [a, b, c] : [a, c, b];
    for (const i of order) solid.positions.push(pts[i][0], pts[i][1], station.z);
    solid.colours.push(colour);
  }
}

/**
 * Skins closed outlines placed along z (a hull from its sections), with caps at both ends.
 * @param {Station[]} stations at least two, every outline closed and with the same point count
 * @param {Paint} paint
 * @param {{ capColour?: string }} [options]
 * @returns {Solid}
 */
export function loft(stations, paint, options = {}) {
  if (stations.length < 2) throw new Error('loft needs at least 2 stations');
  const n = stations[0].outline.points.length;
  if (stations.some((s) => !s.outline.closed || s.outline.points.length !== n)) {
    throw new Error('loft stations must be closed outlines with the same point count');
  }
  /** @type {Solid} */
  const solid = { kind: 'solid', positions: [], colours: [], cloth: null };
  for (let g = 0; g < stations.length - 1; g++) addLoftSides(solid, stations[g], stations[g + 1], g, paint);
  const capColour = options.capColour ?? paintAt(paint, -1, -1);
  const first = stations[0];
  const last = stations[stations.length - 1];
  addCap(solid, first, first.z > last.z, capColour);
  addCap(solid, last, last.z > first.z, capColour);
  return solid;
}

/**
 * Moves every vertex of a solid.
 * @param {Solid} solid
 * @param {Vec3} offset
 * @returns {Solid}
 */
export function moveSolid(solid, offset) {
  const positions = solid.positions.map((v, i) => v + offset[i % 3]);
  return { ...solid, positions };
}

/**
 * An outline pushed along z, centred on z = 0.
 * @param {Outline} outline closed, in the x-y plane
 * @param {number} depth
 * @param {string} colour
 * @returns {Solid}
 */
export function extrude(outline, depth, colour) {
  return loft([{ z: -depth / 2, outline }, { z: depth / 2, outline }], colour);
}

/**
 * A box of size [x, y, z] around a centre.
 * @param {Vec3} size
 * @param {string} colour
 * @param {Vec3} [centre]
 * @returns {Solid}
 */
export function box(size, colour, centre = [0, 0, 0]) {
  const [w, h, d] = size;
  const outline = { kind: /** @type {const} */ ('outline'), points: /** @type {Vec2[]} */ ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]), closed: true };
  return moveSolid(extrude(outline, d, colour), centre);
}

/**
 * A ring of points in the x-y plane (a cylinder section before it is stood up).
 * @param {number} r
 * @param {number} segments
 * @returns {Outline}
 */
function ring(r, segments) {
  /** @type {Vec2[]} */
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    points.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return { kind: 'outline', points, closed: true };
}

/**
 * A cylinder or cone standing on y = 0 and rising along +y.
 * @param {number} rBottom
 * @param {number} rTop
 * @param {number} height
 * @param {string} colour
 * @param {number} [segments]
 * @returns {Solid}
 */
export function cyl(rBottom, rTop, height, colour, segments = 6) {
  const lying = loft([{ z: 0, outline: ring(rBottom, segments) }, { z: height, outline: ring(rTop, segments) }], colour);
  const positions = [];
  for (let i = 0; i < lying.positions.length; i += 3) {
    positions.push(lying.positions[i], lying.positions[i + 2], -lying.positions[i + 1]);
  }
  return { ...lying, positions };
}

/**
 * How free a cloth point is: a sail is held along its edges and bellies in the middle; a flag is
 * held at the hoist (u = 0) and waves more toward the fly.
 * @param {'sail' | 'flag'} hold
 * @param {number} u 0-1 along the bottom edge
 * @param {number} v 0-1 from bottom to top
 */
export function clothFreedom(hold, u, v) {
  if (hold === 'flag') return u;
  return Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
}

/**
 * A point of a bilinear patch.
 * @param {Vec2[]} c corners: bottom-left, bottom-right, top-right, top-left
 * @param {number} u
 * @param {number} v
 * @returns {Vec2}
 */
function patchPoint(c, u, v) {
  const bx = c[0][0] + (c[1][0] - c[0][0]) * u;
  const by = c[0][1] + (c[1][1] - c[0][1]) * u;
  const tx = c[3][0] + (c[2][0] - c[3][0]) * u;
  const ty = c[3][1] + (c[2][1] - c[3][1]) * u;
  return [bx + (tx - bx) * v, by + (ty - by) * v];
}

/**
 * Sail or flag cloth: a patch in the x-y plane (z = 0) between four corners, split into cells.
 * Give the same point twice for a triangle (a lateen sail). It billows along +z or -z.
 * @param {Vec2[]} corners bottom-left, bottom-right, top-right, top-left
 * @param {string | ((u: number, v: number) => string)} paint one name, or a name per cell centre
 * @param {{ cells?: [number, number], hold?: 'sail' | 'flag' }} [options]
 * @returns {Solid}
 */
export function cloth(corners, paint, options = {}) {
  const [nu, nv] = options.cells ?? [6, 6];
  const hold = options.hold ?? 'sail';
  /** @type {Solid} */
  const solid = { kind: 'solid', positions: [], colours: [], cloth: [] };
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const uv = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / nu, b / nv]);
      const colour = typeof paint === 'string' ? paint : paint((i + 0.5) / nu, (j + 0.5) / nv);
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [u, v] = uv[k];
        solid.positions.push(...patchPoint(corners, u, v), 0);
        solid.cloth?.push(0, 0, 1, clothFreedom(hold, u, v));
      }
      solid.colours.push(colour, colour);
    }
  }
  return solid;
}

/**
 * A rope along 3D points, drawn as one-pixel lines.
 * @param {Vec3[]} points at least two
 * @param {string} colour
 * @returns {Strands}
 */
export function rope(points, colour) {
  if (points.length < 2) throw new Error('rope needs at least 2 points');
  const positions = [];
  for (let i = 0; i < points.length - 1; i++) positions.push(...points[i], ...points[i + 1]);
  return { kind: 'strands', positions, colour };
}
