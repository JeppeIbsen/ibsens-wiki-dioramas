// @ts-check
/**
 * Rigid transforms as 3x4 matrices, row-major: [r00 r01 r02 tx, r10 r11 r12 ty, r20 r21 r22 tz].
 * Rotations follow three.js 'XYZ' Euler order (matrix = Rx · Ry · Rz), so render can copy them.
 */

/** @typedef {import('./part.js').Vec3} Vec3 */
/** @typedef {number[]} Matrix 12 numbers */

const DEG = Math.PI / 180;

/** @type {Readonly<Matrix>} */
export const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);

/**
 * Multiplies two transforms: the result applies b first, then a.
 * @param {Readonly<Matrix>} a
 * @param {Readonly<Matrix>} b
 * @returns {Matrix}
 */
export function compose(a, b) {
  /** @type {Matrix} */
  const out = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const sum = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c];
      out.push(c === 3 ? sum + a[r * 4 + 3] : sum);
    }
  }
  return out;
}

/**
 * The transform of a part: rotate by turnDeg (XYZ order), then move to at.
 * @param {Vec3} at
 * @param {Vec3} turnDeg
 * @returns {Matrix}
 */
export function placement(at, turnDeg) {
  const [x, y, z] = turnDeg.map((d) => d * DEG);
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [
    c * e, -c * f, d, at[0],
    a * f + b * e * d, a * e - b * f * d, -b * c, at[1],
    b * f - a * e * d, b * e + a * f * d, a * c, at[2],
  ];
}

/**
 * @param {Readonly<Matrix>} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {Vec3}
 */
export function applyToPoint(m, x, y, z) {
  return [
    m[0] * x + m[1] * y + m[2] * z + m[3],
    m[4] * x + m[5] * y + m[6] * z + m[7],
    m[8] * x + m[9] * y + m[10] * z + m[11],
  ];
}

/**
 * Rotates a direction (no translation).
 * @param {Readonly<Matrix>} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {Vec3}
 */
export function applyToVector(m, x, y, z) {
  return [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
}
