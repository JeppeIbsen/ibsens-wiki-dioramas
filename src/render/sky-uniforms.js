// @ts-check
/**
 * Uniforms for SKY_GLSL. One set is shared by the sky pass and the ocean, so changing the sky
 * also changes its reflection and the haze.
 */
import * as THREE from 'three';

/**
 * @typedef {object} SkyLook colours as sRGB hex strings
 * @property {string} zenith
 * @property {string} horizon
 * @property {string} haze colour at the horizon; also the colour of distant sea
 * @property {number} hazeHeight how high the haze band reaches (direction y, 0.02-0.2)
 * @property {string} sunColour
 * @property {number} sunHalo glow around the sun; 0 at night
 */

/** @typedef {ReturnType<typeof createSkyUniforms>} SkyUniforms */

/**
 * Creates the shared sky uniforms with neutral values.
 */
export function createSkyUniforms() {
  return {
    uSkyZenith: { value: new THREE.Color() },
    uSkyHorizon: { value: new THREE.Color() },
    uHaze: { value: new THREE.Color() },
    uHazeHeight: { value: 0.08 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColour: { value: new THREE.Color() },
    uSunHalo: { value: 1 },
  };
}

/**
 * Writes a sky look and a sun direction into the uniforms.
 * @param {SkyUniforms} uniforms
 * @param {SkyLook} look
 * @param {{ x: number, y: number, z: number }} sunDir unit vector toward the sun
 */
export function applySkyLook(uniforms, look, sunDir) {
  uniforms.uSkyZenith.value.set(look.zenith);
  uniforms.uSkyHorizon.value.set(look.horizon);
  uniforms.uHaze.value.set(look.haze);
  uniforms.uHazeHeight.value = look.hazeHeight;
  uniforms.uSunColour.value.set(look.sunColour);
  uniforms.uSunHalo.value = look.sunHalo;
  uniforms.uSunDir.value.set(sunDir.x, sunDir.y, sunDir.z).normalize();
}
