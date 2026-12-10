// @ts-check
/**
 * A distant light: one point of fixed size on screen with a soft halo, drawn additively, placed
 * far ahead of an observer and lowered by the Earth's curve like the sea it sits on
 * (render/ocean.js lowers the sea the same way, from the camera).
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { vectorFromBearing } from '../core/compass.js';
import { curvatureDrop } from '../core/earth.js';
import { glowAt } from '../core/glow.js';

/**
 * @typedef {object} GlowView
 * @property {THREE.Points} points
 * @property {THREE.PointsMaterial} material
 * @property {import('../../assets/props/glow.js').GlowSettings} settings
 */

/** A soft round dot: a bright core and a halo that fades to nothing at the edge. */
function createDotTexture() {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = r < 0.22 ? 1 : Math.max(0, 1 - r) ** 2 * 0.55;
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the light; add view.points to the scene.
 * @param {import('../../assets/props/glow.js').GlowSettings} settings
 * @returns {GlowView}
 */
export function createGlowView(settings) {
  const material = new THREE.PointsMaterial({
    size: settings.pixels, sizeAttenuation: false, map: createDotTexture(), color: PALETTE[settings.colour],
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.name = 'glow';
  return { points, material, settings };
}

/**
 * Places the light out from an observer (its distance and bearing from the observer's heading), as
 * it is `since` seconds after it first showed.
 * @param {GlowView} view
 * @param {{ x: number, z: number, headingDeg: number }} observer
 * @param {THREE.Camera} camera
 * @param {number} since
 */
export function showGlow(view, observer, camera, since) {
  const { lift, brightness } = glowAt(view.settings, since);
  view.points.visible = brightness > 0;
  if (!view.points.visible) return;
  const ahead = vectorFromBearing(observer.headingDeg + view.settings.bearingDeg);
  const x = observer.x + ahead.x * view.settings.distance;
  const z = observer.z + ahead.z * view.settings.distance;
  const far = Math.hypot(x - camera.position.x, z - camera.position.z);
  view.points.position.set(x, view.settings.height + lift - curvatureDrop(far), z);
  view.material.opacity = brightness;
}
