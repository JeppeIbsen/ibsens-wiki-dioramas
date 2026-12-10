// @ts-check
/**
 * Draws flat figures as instances: one instanced quad mesh for every limb and one instanced disc
 * mesh for every head, per group of figures (a ship's crew). The group is a child of the ship's
 * object, so figures ride, pitch and roll with their deck. Each frame the figures turn to face
 * the camera around the deck's vertical axis (core/billboard.js).
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { triangulate } from '../kit/solids.js';
import { circle } from '../kit/shapes2d.js';
import { facingPlane, figurePieces } from '../core/billboard.js';

/** @typedef {import('../core/billboard.js').Vec3} Vec3 */

/**
 * @typedef {object} FigureDraw one posed figure, in the group's frame
 * @property {import('../core/pose.js').FigureShape} shape
 * @property {Vec3} at its feet
 * @property {number} facingDeg 0 toward -z (a ship's bow), 90 toward +x (starboard)
 * @property {{ skin: string, garment: string, hose: string }} paints
 * @property {{ kind: string, size: number, paint: string } | null} held
 */

/**
 * @typedef {object} FigureView
 * @property {THREE.Group} group
 * @property {THREE.InstancedMesh} limbs
 * @property {THREE.InstancedMesh} discs
 */

/** Instances per figure: eleven limbs plus a held stick; a head plus a held bird. */
const LIMBS_PER_FIGURE = 12;
const DISCS_PER_FIGURE = 2;
const MATERIAL = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
/** @type {Map<string, THREE.Color>} */
const SHADED = new Map();

/**
 * A flat geometry facing +z from 2D points and triangles.
 * @param {[number, number][]} points
 * @param {[number, number, number][]} triangles
 */
function flatGeometry(points, triangles) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y, 0]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0, 0, 1]), 3));
  geometry.setIndex(triangles.flat());
  return geometry;
}

/** The unit quad a limb stretches: x from -0.5 to 0.5, y from 0 to 1. */
function createLimbGeometry() {
  return flatGeometry([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], [[0, 1, 2], [0, 2, 3]]);
}

/** A disc of unit diameter. */
function createDiscGeometry() {
  const points = circle(0.5, 0.5, 10).points;
  return flatGeometry(points, triangulate(points));
}

/**
 * An instanced mesh that is never culled (its instances move every frame).
 * @param {THREE.BufferGeometry} geometry
 * @param {number} count
 */
function createInstances(geometry, count) {
  const mesh = new THREE.InstancedMesh(geometry, MATERIAL, Math.max(1, count));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/**
 * Room for a number of figures. Add view.group to the object the figures stand on.
 * @param {number} capacity
 * @returns {FigureView}
 */
export function createFigureView(capacity) {
  const limbs = createInstances(createLimbGeometry(), capacity * LIMBS_PER_FIGURE);
  const discs = createInstances(createDiscGeometry(), capacity * DISCS_PER_FIGURE);
  const group = new THREE.Group();
  group.name = 'figures';
  group.add(limbs, discs);
  return { group, limbs, discs };
}

/**
 * A palette colour, darkened for the far side; cached.
 * @param {string} paint
 * @param {number} shade
 */
function shadedColour(paint, shade) {
  const key = `${paint}*${shade}`;
  let colour = SHADED.get(key);
  if (!colour) {
    if (!Object.hasOwn(PALETTE, paint)) throw new Error(`Palette has no colour "${paint}"`);
    colour = new THREE.Color(PALETTE[paint]).multiplyScalar(shade);
    SHADED.set(key, colour);
  }
  return colour;
}

/**
 * Writes one piece into the next free instance of a mesh.
 * @param {THREE.InstancedMesh} mesh
 * @param {import('../core/billboard.js').Piece} piece
 */
function pushPiece(mesh, piece) {
  if (mesh.count >= mesh.instanceMatrix.count) return;
  mesh.instanceMatrix.array.set(piece.matrix, mesh.count * 16);
  mesh.setColorAt(mesh.count, shadedColour(piece.paint, piece.shade));
  mesh.count++;
}

/**
 * Where the camera is in the group's frame.
 * @param {FigureView} view
 * @param {THREE.Camera} camera
 * @returns {Vec3}
 */
export function cameraInGroup(view, camera) {
  view.group.updateWorldMatrix(true, false);
  const p = view.group.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
  return [p.x, p.y, p.z];
}

/**
 * Draws figures for this frame, each turned toward the camera.
 * @param {FigureView} view
 * @param {FigureDraw[]} figures
 * @param {THREE.Camera} camera
 */
export function drawFigures(view, figures, camera) {
  const eye = cameraInGroup(view, camera);
  view.limbs.count = 0;
  view.discs.count = 0;
  for (const f of figures) {
    const plane = facingPlane(f.at, eye, f.facingDeg);
    for (const piece of figurePieces(f.shape, plane, f.at, f.paints, f.held)) pushPiece(piece.kind === 'limb' ? view.limbs : view.discs, piece);
  }
  for (const mesh of [view.limbs, view.discs]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
