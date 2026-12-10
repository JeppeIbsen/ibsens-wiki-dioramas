// @ts-check
/**
 * Draws a flock as one instanced mesh: each bird a small "v" (body and two wings) that faces the
 * camera, sized to its wingspan and coloured by its kind. The wings beat in the vertex shader,
 * from an angle per bird set each frame (core/flock.js).
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { createFlock, placeBirds } from '../core/flock.js';

/**
 * @typedef {object} FlockView
 * @property {THREE.InstancedMesh} mesh
 * @property {THREE.InstancedBufferAttribute} flap radians per bird
 */

/** Where each wing hinges, in wingspans from the middle. */
const HINGE = 0.04;

const FLAP_PARS = /* glsl */ `
attribute float aWing;
attribute float aFlap;
`;

const FLAP_BEGIN = /* glsl */ `
vec3 transformed = vec3( position );
if ( aWing != 0.0 ) {
  vec2 hinge = vec2( ${HINGE.toFixed(3)} * aWing, 0.0 );
  vec2 d = transformed.xy - hinge;
  float a = aFlap * aWing;
  transformed.xy = hinge + vec2( d.x * cos( a ) - d.y * sin( a ), d.x * sin( a ) + d.y * cos( a ) );
}
`;

/**
 * The bird shape in wingspans: a small body and two swept wings; aWing marks wing vertices.
 * @returns {THREE.BufferGeometry}
 */
function createBirdGeometry() {
  const h = HINGE;
  /** @type {[number, number, number][]} x, y, wing side */
  const points = [
    [0, 0.07, 0], [-0.06, 0, 0], [0, -0.05, 0], [0.06, 0, 0],
    [h, 0.035, 1], [h, -0.03, 1], [0.5, -0.03, 1],
    [-h, 0.035, -1], [-h, -0.03, -1], [-0.5, -0.03, -1],
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y, 0]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0, 0, 1]), 3));
  geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(points.map((p) => p[2]), 1));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 9, 8]);
  return geometry;
}

/** Birds overhead show their shaded undersides, so they read darker than their plumage. */
const UNDERSIDE_SHADE = 0.7;

/** A Lambert material whose wings beat. */
function createFlapMaterial() {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: new THREE.Color(UNDERSIDE_SHADE, UNDERSIDE_SHADE, UNDERSIDE_SHADE) });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FLAP_PARS}`)
      .replace('#include <begin_vertex>', FLAP_BEGIN);
  };
  material.customProgramCacheKey = () => 'bird-flap';
  return material;
}

/**
 * Room for a number of birds. Add view.mesh to the scene.
 * @param {number} capacity
 * @returns {FlockView}
 */
export function createFlockView(capacity) {
  const geometry = createBirdGeometry();
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  flap.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aFlap', flap);
  const mesh = new THREE.InstancedMesh(geometry, createFlapMaterial(), capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = 'flock';
  return { mesh, flap };
}

/**
 * Draws birds for this frame, each facing the camera.
 * @param {FlockView} view
 * @param {import('../core/flock.js').BirdPlace[]} places
 * @param {{ span: number, colour: string }[]} kinds wingspan and palette colour per kind index
 * @param {THREE.Camera} camera
 */
export function drawFlock(view, places, kinds, camera) {
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements;
  const colours = kinds.map((k) => new THREE.Color(PALETTE[k.colour]));
  const count = Math.min(places.length, view.flap.count);
  const array = view.mesh.instanceMatrix.array;
  for (let i = 0; i < count; i++) {
    const p = places[i];
    const s = kinds[p.kind].span;
    array.set([e[0] * s, e[1] * s, e[2] * s, 0, e[4] * s, e[5] * s, e[6] * s, 0, e[8], e[9], e[10], 0, p.x, p.y, p.z, 1], i * 16);
    view.flap.array[i] = (p.flapDeg * Math.PI) / 180;
    view.mesh.setColorAt(i, colours[p.kind]);
  }
  view.mesh.count = count;
  view.mesh.instanceMatrix.needsUpdate = true;
  view.flap.needsUpdate = true;
  if (view.mesh.instanceColor) view.mesh.instanceColor.needsUpdate = true;
}

/**
 * @typedef {object} FlockActor a flock on its route, with any scatters so far
 * @property {import('../core/flock.js').FlockBird[]} birds
 * @property {import('../core/flock.js').Route} route
 * @property {import('../core/flock.js').Scatter[]} scatters
 * @property {{ span: number, colour: string }[]} kinds
 * @property {FlockView} view
 */

/**
 * Builds a flock from its cast entry and the cast's birds, and adds it to the scene.
 * @param {import('three').Scene} scene
 * @param {import('../../assets/birds/bird.js').FlockSettings} settings
 * @param {Readonly<Record<string, import('../../assets/birds/bird.js').BirdAsset>>} birds the cast's birds, by id
 * @param {import('../core/flock.js').Route} route
 * @param {number} seed
 * @returns {FlockActor}
 */
export function releaseFlock(scene, settings, birds, route, seed) {
  const view = createFlockView(settings.size);
  scene.add(view.mesh);
  const kinds = settings.kinds.map((id) => ({ span: birds[id].settings.span, colour: birds[id].settings.colour.back }));
  return { birds: createFlock(settings, seed), route, scatters: [], kinds, view };
}

/**
 * Draws the flock as it is at time t.
 * @param {FlockActor} flock
 * @param {number} t
 * @param {THREE.Camera} camera
 */
export function drawFlockActor(flock, t, camera) {
  drawFlock(flock.view, placeBirds(flock.birds, flock.route, flock.scatters, t), flock.kinds, camera);
}
