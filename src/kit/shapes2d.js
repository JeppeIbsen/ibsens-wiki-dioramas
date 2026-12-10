// @ts-check
/**
 * 2D primitives of the shape kit: outlines in a plane, used as hull sections, extrude profiles
 * and cloth shapes. Pure plain data: an outline is a list of [x, y] points, closed or open.
 * Closed outlines run counter-clockwise.
 */

/** @typedef {[number, number]} Vec2 */

/**
 * @typedef {object} Outline
 * @property {'outline'} kind
 * @property {Vec2[]} points
 * @property {boolean} closed
 */

/**
 * Twice the signed area of a point loop; positive when it runs counter-clockwise.
 * @param {Vec2[]} points
 * @returns {number}
 */
export function signedArea2(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    sum += x0 * y1 - x1 * y0;
  }
  return sum;
}

/**
 * A closed polygon. Clockwise input is reversed, so every closed outline runs counter-clockwise.
 * @param {Vec2[]} points at least three
 * @returns {Outline}
 */
export function poly(points) {
  if (points.length < 3) throw new Error('poly needs at least 3 points');
  const copy = points.map(([x, y]) => /** @type {Vec2} */ ([x, y]));
  return { kind: 'outline', points: signedArea2(copy) < 0 ? copy.reverse() : copy, closed: true };
}

/**
 * An open polyline.
 * @param {Vec2[]} points at least two
 * @returns {Outline}
 */
export function line(points) {
  if (points.length < 2) throw new Error('line needs at least 2 points');
  return { kind: 'outline', points: points.map(([x, y]) => /** @type {Vec2} */ ([x, y])), closed: false };
}

/**
 * An axis-aligned rectangle.
 * @param {number} w
 * @param {number} h
 * @param {Vec2} [centre]
 * @returns {Outline}
 */
export function rect(w, h, centre = [0, 0]) {
  const [cx, cy] = centre;
  return poly([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]);
}

/**
 * A circle, or an ellipse when ry differs from rx. The first point lies on +x.
 * @param {number} rx
 * @param {number} [ry]
 * @param {number} [segments]
 * @param {Vec2} [centre]
 * @returns {Outline}
 */
export function circle(rx, ry = rx, segments = 12, centre = [0, 0]) {
  const [cx, cy] = centre;
  /** @type {Vec2[]} */
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    points.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return poly(points);
}
