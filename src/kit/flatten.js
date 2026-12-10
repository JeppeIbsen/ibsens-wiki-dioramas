// @ts-check
/**
 * Flattens a part tree into rigid parts: the root, plus one per part with a joint. Shapes in
 * parts without a joint are moved into the frame of the nearest rigid part above them and merged,
 * so render/compile.js makes one geometry per rigid part.
 */
import { IDENTITY, applyToPoint, applyToVector, compose, placement } from './transform.js';

/** @typedef {import('./part.js').Part} Part */
/** @typedef {import('./part.js').Shape} Shape */
/** @typedef {import('./transform.js').Matrix} Matrix */

/**
 * @typedef {object} MergedMesh
 * @property {number[]} positions x, y, z per vertex, three per triangle
 * @property {string[]} colours palette name per triangle
 * @property {number[]} cloth per vertex: billow direction x, y, z and freedom; zeros if rigid
 */

/**
 * @typedef {object} RigidPart
 * @property {string} name
 * @property {string | null} joint
 * @property {Matrix} rest where the part sits in its rigid parent (or the asset, for the root)
 * @property {MergedMesh} mesh
 * @property {{ positions: number[], colours: string[] }} lines two ends per segment; colour per segment
 * @property {[number, number, number] | null} clothNormal mean billow direction, or null if no cloth
 * @property {string[]} names every part merged in, this one first
 * @property {string[]} tags checklist ids drawn by the merged parts
 * @property {RigidPart[]} children
 */

/**
 * @param {Part} part
 * @param {Matrix} rest
 * @returns {RigidPart}
 */
function createRigidPart(part, rest) {
  return {
    name: part.name, joint: part.joint, rest,
    mesh: { positions: [], colours: [], cloth: [] },
    lines: { positions: [], colours: [] },
    clothNormal: null, names: [part.name], tags: [...part.tags], children: [],
  };
}

/**
 * Appends a solid, moved by m, to a merged mesh.
 * @param {MergedMesh} mesh
 * @param {import('./solids.js').Solid} solid
 * @param {Readonly<Matrix>} m
 */
function mergeSolid(mesh, solid, m) {
  for (let i = 0; i < solid.positions.length; i += 3) {
    mesh.positions.push(...applyToPoint(m, solid.positions[i], solid.positions[i + 1], solid.positions[i + 2]));
    const c = solid.cloth ? solid.cloth.slice((i / 3) * 4, (i / 3) * 4 + 4) : [0, 0, 0, 0];
    mesh.cloth.push(...applyToVector(m, c[0], c[1], c[2]), c[3]);
  }
  mesh.colours.push(...solid.colours);
}

/**
 * Appends rope segments, moved by m.
 * @param {RigidPart['lines']} lines
 * @param {import('./solids.js').Strands} strands
 * @param {Readonly<Matrix>} m
 */
function mergeStrands(lines, strands, m) {
  for (let i = 0; i < strands.positions.length; i += 3) {
    lines.positions.push(...applyToPoint(m, strands.positions[i], strands.positions[i + 1], strands.positions[i + 2]));
  }
  for (let i = 0; i < strands.positions.length; i += 6) lines.colours.push(strands.colour);
}

/**
 * Collects a part's children into a rigid part; m maps the part's frame to the rigid part's.
 * @param {Part} part
 * @param {Readonly<Matrix>} m
 * @param {RigidPart} rigid
 */
function collectChildren(part, m, rigid) {
  for (const child of part.children) {
    if (child.kind === 'solid') mergeSolid(rigid.mesh, child, m);
    else if (child.kind === 'strands') mergeStrands(rigid.lines, child, m);
    else if (child.joint) rigid.children.push(flattenRigid(child, compose(m, placement(child.at, child.turnDeg))));
    else {
      rigid.names.push(child.name);
      rigid.tags.push(...child.tags);
      collectChildren(child, compose(m, placement(child.at, child.turnDeg)), rigid);
    }
  }
}

/**
 * The mean billow direction of a mesh's free cloth, normalised.
 * @param {MergedMesh} mesh
 * @returns {[number, number, number] | null}
 */
export function meanClothNormal(mesh) {
  let [x, y, z] = [0, 0, 0];
  for (let i = 0; i < mesh.cloth.length; i += 4) {
    const w = mesh.cloth[i + 3];
    x += mesh.cloth[i] * w; y += mesh.cloth[i + 1] * w; z += mesh.cloth[i + 2] * w;
  }
  const len = Math.hypot(x, y, z);
  return len > 1e-9 ? [x / len, y / len, z / len] : null;
}

/**
 * @param {Part} part
 * @param {Matrix} rest
 * @returns {RigidPart}
 */
function flattenRigid(part, rest) {
  const rigid = createRigidPart(part, rest);
  collectChildren(part, IDENTITY, rigid);
  rigid.clothNormal = meanClothNormal(rigid.mesh);
  return rigid;
}

/**
 * Flattens an asset's part tree. The root is always rigid.
 * @param {Part} root
 * @returns {RigidPart}
 */
export function flattenParts(root) {
  return flattenRigid(root, placement(root.at, root.turnDeg));
}

/**
 * Visits a rigid part and every rigid part below it.
 * @param {RigidPart} rigid
 * @param {(r: RigidPart) => void} visit
 */
export function walkRigidParts(rigid, visit) {
  visit(rigid);
  for (const child of rigid.children) walkRigidParts(child, visit);
}

/**
 * Where a named part sits in its asset's frame, found depth first: the transform of its own
 * frame. Valid for parts with no moving (jointed) part above them.
 * @param {Part} root
 * @param {string} name
 * @returns {Matrix | null}
 */
export function locatePart(root, name) {
  const here = placement(root.at, root.turnDeg);
  if (root.name === name) return here;
  for (const child of root.children) {
    if (child.kind !== 'part') continue;
    const found = locatePart(child, name);
    if (found) return compose(here, found);
  }
  return null;
}
