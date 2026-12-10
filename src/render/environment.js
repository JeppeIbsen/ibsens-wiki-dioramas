// @ts-check
/**
 * Sea and sky together: one shared set of sky uniforms, the sky pass and the ocean, set from a
 * light preset, a sea state and a time of day.
 */
import * as THREE from 'three';
import { towardFrom, vectorFromBearing } from '../core/compass.js';
import { northStarDirection, sunDirection } from '../core/sun.js';
import { buildWaveSet } from '../core/waves.js';
import { createOcean, setOceanLook, setOceanWaves, updateOcean } from './ocean.js';
import { createSky, setHeavens, updateSky } from './sky.js';
import { applySkyLook, createSkyUniforms } from './sky-uniforms.js';

/**
 * @typedef {object} Setting
 * @property {import('../../assets/skies.js').LightPreset} light
 * @property {import('../../assets/sea-states.js').SeaState} sea
 * @property {import('../core/sun.js').SunTime} time
 */

/**
 * @typedef {object} Environment
 * @property {import('./sky-uniforms.js').SkyUniforms} skyUniforms
 * @property {import('./sky.js').Sky} sky
 * @property {import('./ocean.js').Ocean} ocean
 * @property {THREE.DirectionalLight} sunLight
 * @property {THREE.HemisphereLight} skyLight
 * @property {{ x: number, z: number }} wind velocity in metres per second
 * @property {string} foam foam colour of the current light, sRGB hex (wakes use it)
 */

/** Built wave sets per sea state, so switching settings every frame (the sheet) stays cheap. */
/** @type {WeakMap<object, { waves: import('../core/waves.js').Wave[], ripples: import('../core/waves.js').Wave[] }>} */
const builtSeas = new WeakMap();

/**
 * Builds (once) the waves and ripples of a sea state.
 * @param {import('../../assets/sea-states.js').SeaState} sea
 */
export function buildSea(sea) {
  let built = builtSeas.get(sea);
  if (!built) {
    built = { waves: buildWaveSet(sea.systems, sea.seed), ripples: buildWaveSet(sea.ripples, sea.seed + 1) };
    builtSeas.set(sea, built);
  }
  return built;
}

/**
 * A sea state's wind as a velocity on the sea plane, metres per second.
 * @param {import('../../assets/sea-states.js').SeaState} sea
 * @returns {{ x: number, z: number }}
 */
export function windVelocity(sea) {
  const toward = vectorFromBearing(towardFrom(sea.wind.fromDeg));
  return { x: toward.x * sea.wind.speed, z: toward.z * sea.wind.speed };
}

/** Foam drifts at a small fraction of the wind speed; clouds aloft a bit faster than the wind. */
const FOAM_DRIFT = 0.08;
const CLOUD_DRIFT = 1.5;

/**
 * Creates the sky and the ocean and adds them to a scene.
 * @param {import('three').Scene} scene
 * @returns {Environment}
 */
export function createEnvironment(scene) {
  const skyUniforms = createSkyUniforms();
  const sky = createSky(skyUniforms);
  const ocean = createOcean(skyUniforms);
  const sunLight = new THREE.DirectionalLight();
  const skyLight = new THREE.HemisphereLight();
  scene.add(sky.mesh, ocean.mesh, sunLight, sunLight.target, skyLight);
  return { skyUniforms, sky, ocean, sunLight, skyLight, wind: { x: 0, z: 0 }, foam: '#ffffff' };
}

/**
 * Lights for lit objects: the sun (none below the horizon) and the sky above the sea.
 * @param {Environment} env
 * @param {import('../../assets/skies.js').LightPreset} light
 * @param {{ x: number, y: number, z: number }} sun unit vector toward the sun
 */
function setLights(env, light, sun) {
  env.sunLight.position.set(sun.x, sun.y, sun.z).multiplyScalar(1000);
  env.sunLight.color.set(light.sky.sunColour);
  env.sunLight.intensity = sun.y > 0 ? light.lights.sun : 0;
  env.skyLight.color.set(light.sky.horizon);
  env.skyLight.groundColor.set(light.sea.water);
  env.skyLight.intensity = light.lights.ambient;
}

/**
 * Applies a setting: sky, sun, stars, water look and waves.
 * @param {Environment} env
 * @param {Setting} setting
 */
export function applySetting(env, setting) {
  const sun = sunDirection(setting.time);
  applySkyLook(env.skyUniforms, setting.light.sky, sun);
  setLights(env, setting.light, sun);
  setHeavens(env.sky, setting.light.heavens, northStarDirection(setting.time.latitudeDeg));
  setOceanLook(env.ocean, setting.light.sea);
  env.foam = setting.light.sea.foam;
  env.wind = windVelocity(setting.sea);
  const { waves, ripples } = buildSea(setting.sea);
  setOceanWaves(env.ocean, waves, ripples, setting.sea.foam, { x: env.wind.x * FOAM_DRIFT, z: env.wind.z * FOAM_DRIFT });
}

/**
 * Updates sky and ocean for one camera and viewport.
 * @param {Environment} env
 * @param {import('three').PerspectiveCamera} camera
 * @param {{ width: number, height: number }} viewport drawing-buffer pixels
 * @param {number} t seconds
 */
export function updateEnvironment(env, camera, viewport, t) {
  updateSky(env.sky, camera, viewport, { x: env.wind.x * CLOUD_DRIFT * t, z: env.wind.z * CLOUD_DRIFT * t });
  updateOcean(env.ocean, camera, viewport, t);
}
