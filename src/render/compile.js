// @ts-check
/**
 * Kit data to three.js: one merged, flat-shaded geometry with vertex colours per rigid part,
 * plus its ropes as one-pixel lines. Cloth (sails, flags) billows and flutters in the vertex
 * shader; each rigid part with cloth has its own billow and flutter uniforms.
 */
import * as THREE from 'three';
import { flattenParts } from '../kit/flatten.js';

/** One clock for all cloth, in seconds. */
export const CLOTH_TIME = { value: 0 };

/**
 * @typedef {object} ClothUniforms
 * @property {{ value: number }} uBillow metres the freest cloth bellies along its billow direction
 * @property {{ value: number }} uFlutter metres of travelling ripple on top
 * @property {{ value: number }} uPhase radians, so parts do not ripple in step
 */

/**
 * @typedef {object} CompiledPart
 * @property {import('../kit/flatten.js').RigidPart} rigid
 * @property {THREE.Group} object
 * @property {THREE.Quaternion} restQuaternion
 * @property {ClothUniforms | null} cloth
 */

/**
 * @typedef {object} CompiledAsset
 * @property {THREE.Group} object
 * @property {CompiledPart[]} parts every rigid part, root first
 * @property {THREE.LineBasicMaterial} lineMaterial this asset's own, so ropes can fade per asset
 */

const CLOTH_PARS = /* glsl */ `
attribute vec4 aCloth;
uniform float uBillow;
uniform float uFlutter;
uniform float uPhase;
uniform float uClothTime;
`;

const CLOTH_BEGIN = /* glsl */ `
vec3 transformed = vec3( position );
float ripple = sin( aCloth.w * 6.0 + position.y * 0.9 - uClothTime * 9.0 + uPhase );
transformed += aCloth.xyz * aCloth.w * ( uBillow + uFlutter * ripple );
`;

const SOLID_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

/**
 * A Lambert material whose vertices billow and flutter.
 * @param {ClothUniforms} uniforms
 * @returns {THREE.MeshLambertMaterial}
 */
function createClothMaterial(uniforms) {
  const material = SOLID_MATERIAL.clone();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uClothTime: CLOTH_TIME });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CLOTH_PARS}`)
      .replace('#include <begin_vertex>', CLOTH_BEGIN);
  };
  material.customProgramCacheKey = () => 'cloth';
  return material;
}

/**
 * Linear RGB of a palette colour.
 * @param {Readonly<Record<string, string>>} palette sRGB hex by name
 * @param {string} name
 * @returns {THREE.Color}
 */
function paletteColour(palette, name) {
  if (!Object.hasOwn(palette, name)) throw new Error(`Palette has no colour "${name}"`);
  return new THREE.Color(palette[name]);
}

/**
 * Repeats each item's colour for its vertices, as a flat RGB array.
 * @param {string[]} names one per item
 * @param {number} perItem vertices per item
 * @param {Readonly<Record<string, string>>} palette
 */
function expandColours(names, perItem, palette) {
  const out = new Float32Array(names.length * perItem * 3);
  names.forEach((name, i) => {
    const c = paletteColour(palette, name);
    for (let k = 0; k < perItem; k++) out.set([c.r, c.g, c.b], (i * perItem + k) * 3);
  });
  return out;
}

/**
 * @param {import('../kit/flatten.js').MergedMesh} mesh
 * @param {Readonly<Record<string, string>>} palette
 * @returns {THREE.BufferGeometry}
 */
function buildMeshGeometry(mesh, palette) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(expandColours(mesh.colours, 3, palette), 3));
  geometry.setAttribute('aCloth', new THREE.Float32BufferAttribute(mesh.cloth, 4));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * @param {import('../kit/flatten.js').RigidPart['lines']} lines
 * @param {Readonly<Record<string, string>>} palette
 * @returns {THREE.BufferGeometry}
 */
function buildLineGeometry(lines, palette) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines.positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(expandColours(lines.colours, 2, palette), 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Places a group at a rigid part's rest transform.
 * @param {THREE.Group} group
 * @param {import('../kit/transform.js').Matrix} rest row-major 3x4
 */
function placeGroup(group, rest) {
  const m = new THREE.Matrix4().set(...rest, 0, 0, 0, 1);
  m.decompose(group.position, group.quaternion, group.scale);
}

/**
 * Builds the group, mesh and lines of one rigid part (not its children).
 * @param {import('../kit/flatten.js').RigidPart} rigid
 * @param {Readonly<Record<string, string>>} palette
 * @param {THREE.LineBasicMaterial} lineMaterial
 * @param {number} index
 * @returns {CompiledPart}
 */
function compileRigidPart(rigid, palette, lineMaterial, index) {
  const object = new THREE.Group();
  object.name = rigid.name;
  placeGroup(object, rigid.rest);
  const cloth = rigid.clothNormal ? { uBillow: { value: 0 }, uFlutter: { value: 0 }, uPhase: { value: index * 1.7 } } : null;
  if (rigid.mesh.positions.length > 0) {
    object.add(new THREE.Mesh(buildMeshGeometry(rigid.mesh, palette), cloth ? createClothMaterial(cloth) : SOLID_MATERIAL));
  }
  if (rigid.lines.positions.length > 0) object.add(new THREE.LineSegments(buildLineGeometry(rigid.lines, palette), lineMaterial));
  return { rigid, object, restQuaternion: object.quaternion.clone(), cloth };
}

/**
 * Compiles a rigid part and everything below it, parenting the groups.
 * @param {import('../kit/flatten.js').RigidPart} rigid
 * @param {Readonly<Record<string, string>>} palette
 * @param {THREE.LineBasicMaterial} lineMaterial
 * @param {CompiledPart[]} out
 * @returns {THREE.Group}
 */
function compileTree(rigid, palette, lineMaterial, out) {
  const compiled = compileRigidPart(rigid, palette, lineMaterial, out.length);
  out.push(compiled);
  for (const child of rigid.children) compiled.object.add(compileTree(child, palette, lineMaterial, out));
  return compiled.object;
}

/**
 * Compiles an asset's part tree into a three.js group.
 * @param {import('../kit/part.js').Part} root
 * @param {Readonly<Record<string, string>>} palette sRGB hex by name
 * @returns {CompiledAsset}
 */
export function compileParts(root, palette) {
  const lineMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true });
  /** @type {CompiledPart[]} */
  const parts = [];
  const object = compileTree(flattenParts(root), palette, lineMaterial, parts);
  return { object, parts, lineMaterial };
}
