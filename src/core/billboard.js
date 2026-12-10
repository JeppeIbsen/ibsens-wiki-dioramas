// @ts-check
/**
 * Flat figures that turn to face the camera around their vertical axis. A figure is drawn side
 * on in its own plane (x forward, y up); here that plane is stood up facing the camera, mirrored
 * so the figure faces the way it is heading, and squashed when it heads toward or away from the
 * camera. Every limb becomes a matrix for a unit quad (x -0.5 to 0.5, y 0 to 1), every head a
 * matrix for a unit-diameter disc. Matrices are column-major 4x4, as three.js stores them.
 * Pure: works in whatever frame the inputs share (the ship's, for figures on deck).
 */
import { hangingDirection } from './pose.js';

/** @typedef {[number, number, number]} Vec3 */
/** @typedef {[number, number]} Vec2 */

/**
 * @typedef {object} FacingPlane
 * @property {Vec3} right horizontal, toward the right of the screen
 * @property {Vec3} normal horizontal, toward the camera
 * @property {number} sign +1 if the figure faces screen right, -1 if left
 * @property {number} squash 0.45-1: how much of a forward reach shows
 */

/**
 * @typedef {object} Piece one instance to draw
 * @property {'limb' | 'disc'} kind
 * @property {number[]} matrix 16 numbers, column-major
 * @property {string} paint palette name
 * @property {number} shade 1 for near parts, less for the far side
 */

/** Metres between drawing layers, toward the camera, so limbs overlap without flicker. */
const LAYER_STEP = 0.05;
const FAR_SHADE = 0.78;

/**
 * The plane a figure at `at`, heading facingDeg (0 toward -z, 90 toward +x), is drawn in.
 * @param {Vec3} at
 * @param {Vec3} camera
 * @param {number} facingDeg
 * @returns {FacingPlane}
 */
export function facingPlane(at, camera, facingDeg) {
  let [hx, hz] = [camera[0] - at[0], camera[2] - at[2]];
  const len = Math.hypot(hx, hz);
  [hx, hz] = len > 1e-9 ? [hx / len, hz / len] : [0, 1];
  const right = /** @type {Vec3} */ ([hz, 0, -hx]);
  const a = (facingDeg * Math.PI) / 180;
  const side = Math.sin(a) * right[0] - Math.cos(a) * right[2];
  return { right, normal: [hx, 0, hz], sign: side >= 0 ? 1 : -1, squash: 0.45 + 0.55 * Math.abs(side) };
}

/**
 * Where a point of the figure's plane lands.
 * @param {FacingPlane} plane
 * @param {Vec3} origin the figure's feet
 * @param {Vec2} p
 * @param {number} layer
 * @returns {Vec3}
 */
export function placePoint(plane, origin, p, layer) {
  const x = p[0] * plane.sign * plane.squash;
  const d = layer * LAYER_STEP;
  return [
    origin[0] + plane.right[0] * x + plane.normal[0] * d,
    origin[1] + p[1],
    origin[2] + plane.right[2] * x + plane.normal[2] * d,
  ];
}

/**
 * A column-major matrix from three axes and a translation.
 * @param {Vec3} x @param {Vec3} y @param {Vec3} z @param {Vec3} t
 * @returns {number[]}
 */
function axesMatrix(x, y, z, t) {
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, t[0], t[1], t[2], 1];
}

/**
 * A plane direction (screen right, up) as a vector in the frame.
 * @param {FacingPlane} plane
 * @param {number} sx
 * @param {number} sy
 * @returns {Vec3}
 */
function planeVector(plane, sx, sy) {
  return [plane.right[0] * sx, sy, plane.right[2] * sx];
}

/**
 * The matrix that stretches the unit quad from a to b with a width.
 * @param {FacingPlane} plane
 * @param {Vec3} origin
 * @param {Vec2} a
 * @param {Vec2} b
 * @param {number} width
 * @param {number} layer
 */
export function limbMatrix(plane, origin, a, b, width, layer) {
  const k = plane.sign * plane.squash;
  const [dx, dy] = [(b[0] - a[0]) * k, b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1e-6;
  const across = planeVector(plane, (-dy / len) * width, (dx / len) * width);
  return axesMatrix(across, planeVector(plane, dx, dy), plane.normal, placePoint(plane, origin, a, layer));
}

/**
 * The matrix that places the unit disc at a point with a diameter.
 * @param {FacingPlane} plane
 * @param {Vec3} origin
 * @param {Vec2} at
 * @param {number} diameter
 * @param {number} layer
 */
export function discMatrix(plane, origin, at, diameter, layer) {
  return axesMatrix(planeVector(plane, diameter, 0), [0, diameter, 0], plane.normal, placePoint(plane, origin, at, layer));
}

/**
 * The piece a hand holds: a disc (a caught bird) or a stick along the forearm (a linstock).
 * @param {import('./pose.js').FigureShape} shape
 * @param {FacingPlane} plane
 * @param {Vec3} origin
 * @param {{ kind: string, size: number, paint: string }} prop
 * @returns {Piece}
 */
function heldPiece(shape, plane, origin, prop) {
  if (prop.kind === 'disc') return { kind: 'disc', matrix: discMatrix(plane, origin, shape.hand.at, prop.size, 4), paint: prop.paint, shade: 1 };
  const [dx, dy] = hangingDirection(shape.hand.angleDeg);
  const tip = /** @type {Vec2} */ ([shape.hand.at[0] + dx * prop.size, shape.hand.at[1] + dy * prop.size]);
  return { kind: 'limb', matrix: limbMatrix(plane, origin, shape.hand.at, tip, 0.05, 4), paint: prop.paint, shade: 1 };
}

/**
 * Every piece of a posed figure.
 * @param {import('./pose.js').FigureShape} shape
 * @param {FacingPlane} plane
 * @param {Vec3} origin the figure's feet, in the frame of the plane
 * @param {{ skin: string, garment: string, hose: string }} paints
 * @param {{ kind: string, size: number, paint: string } | null} held
 * @returns {Piece[]}
 */
export function figurePieces(shape, plane, origin, paints, held) {
  /** @type {Piece[]} */
  const pieces = shape.limbs.map((l) => ({
    kind: /** @type {const} */ ('limb'), matrix: limbMatrix(plane, origin, l.from, l.to, l.width, l.layer),
    paint: paints[l.paint], shade: l.far ? FAR_SHADE : 1,
  }));
  pieces.push({ kind: 'disc', matrix: discMatrix(plane, origin, shape.head.at, shape.head.radius * 2, 1), paint: paints.skin, shade: 1 });
  if (held) pieces.push(heldPiece(shape, plane, origin, held));
  return pieces;
}
