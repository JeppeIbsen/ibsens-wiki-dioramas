// @ts-check
/**
 * Draws a wake ribbon (core/wake.js) on the sea: each cross-section is lifted to the wave height
 * there. Young foam is nearly solid; noise fixed in the water breaks older foam into patches.
 */
import * as THREE from 'three';
import { sampleSurface } from '../core/waves.js';
import { NOISE_GLSL } from './glsl/noise.glsl.js';

/** Cross-sections the ribbon can hold; older ones are dropped first. */
const MAX_EDGES = 96;
/** Metres above the sampled sea, so the foam is not hidden between ocean grid points. */
const LIFT = 0.12;

/**
 * @typedef {object} WakeView
 * @property {THREE.Mesh} mesh
 * @property {THREE.BufferGeometry} geometry
 * @property {THREE.ShaderMaterial} material
 * @property {string} foam the foam colour set last
 */

const VERTEX = /* glsl */ `
attribute float aFade;
attribute float aAcross;
varying float vFade;
varying float vAcross;
varying vec2 vWater;
void main() {
  vFade = aFade;
  vAcross = aAcross;
  vWater = (modelMatrix * vec4(position, 1.0)).xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
${NOISE_GLSL}
uniform vec3 uFoam;
varying float vFade;
varying float vAcross;
varying vec2 vWater;
void main() {
  float edge = abs(vAcross);
  float fresh = vFade * vFade;
  float streaks = fbm(vWater * 0.3);
  float foam = smoothstep(0.45 - 0.4 * fresh, 0.7, streaks + 0.22 * edge);
  float alpha = vFade * foam * mix(0.35 + 0.65 * edge, 1.0, fresh) * (1.0 - smoothstep(0.85, 1.0, edge));
  gl_FragColor = vec4(uFoam, alpha * 0.85);
  #include <colorspace_fragment>
}
`;

/**
 * Two vertices per cross-section, two triangles per gap.
 * @returns {number[]}
 */
function ribbonIndex() {
  const index = [];
  for (let i = 0; i < MAX_EDGES - 1; i++) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  return index;
}

/** @returns {WakeView} */
export function createWakeView() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_EDGES * 6), 3).setUsage(THREE.DynamicDrawUsage));
  for (const name of ['aFade', 'aAcross']) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX_EDGES * 2), 1).setUsage(THREE.DynamicDrawUsage));
  }
  geometry.setIndex(ribbonIndex());
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, uniforms: { uFoam: { value: new THREE.Color() } },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, geometry, material, foam: '' };
}

/**
 * Lays the ribbon on the sea for this frame.
 * @param {WakeView} view
 * @param {import('../core/wake.js').WakeEdge[]} edges oldest first
 * @param {import('../core/waves.js').Wave[]} waves
 * @param {number[]} phases
 * @param {string} foam sRGB hex
 */
export function updateWakeView(view, edges, waves, phases, foam) {
  if (foam !== view.foam) {
    view.material.uniforms.uFoam.value.set(foam);
    view.foam = foam;
  }
  const kept = edges.slice(-MAX_EDGES);
  const attr = (/** @type {string} */ name) => /** @type {THREE.BufferAttribute} */ (view.geometry.getAttribute(name));
  const [pos, fade, across] = ['position', 'aFade', 'aAcross'].map(attr);
  kept.forEach((e, i) => {
    pos.setXYZ(2 * i, e.lx, sampleSurface(waves, phases, e.lx, e.lz).height + LIFT, e.lz);
    pos.setXYZ(2 * i + 1, e.rx, sampleSurface(waves, phases, e.rx, e.rz).height + LIFT, e.rz);
    fade.setX(2 * i, e.fade); fade.setX(2 * i + 1, e.fade);
    across.setX(2 * i, -1); across.setX(2 * i + 1, 1);
  });
  for (const a of [pos, fade, across]) a.needsUpdate = true;
  view.geometry.setDrawRange(0, Math.max(0, kept.length - 1) * 6);
}
