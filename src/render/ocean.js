// @ts-check
/**
 * The ocean: a projected grid. The mesh is a grid in screen space; the vertex shader casts each
 * vertex's ray onto the sea, so detail sits where the camera looks, out to the true horizon of a
 * curved Earth. Waves come from WAVES_GLSL, the twin of core/waves.js.
 */
import * as THREE from 'three';
import { DEG } from '../core/compass.js';
import { horizonDistance } from '../core/earth.js';
import { computeWavePhases, waveAmplitude } from '../core/waves.js';
import { NOISE_GLSL } from './glsl/noise.glsl.js';
import { SKY_GLSL } from './glsl/sky.glsl.js';
import { MAX_RIPPLES, MAX_WAVES, WAVES_GLSL } from './glsl/waves.glsl.js';

const GRID_COLUMNS = 480;
const GRID_ROWS = 540;
/** The grid spans a little more than the screen, so displaced edges never show a gap. */
const GRID_SPAN = 2.3;

/**
 * @typedef {object} SeaLook colours as sRGB hex strings
 * @property {string} water body colour of deep water
 * @property {string} scatter light through thin crests
 * @property {string} foam
 * @property {number} glintStrength
 * @property {number} glintPower
 * @property {number} hazeDistance distance at which haze hides about two thirds of the sea, metres
 */

/**
 * @typedef {object} Ocean
 * @property {THREE.Mesh} mesh
 * @property {THREE.ShaderMaterial} material
 * @property {import('../core/waves.js').Wave[]} waves
 * @property {import('../core/waves.js').Wave[]} ripples
 * @property {{ x: number, z: number }} drift foam drift in metres per second
 */

const VERTEX_SHADER = /* glsl */ `
${WAVES_GLSL}
uniform mat4 uInvViewProj;
uniform float uHorizonDistance;
uniform float uGridPixels;
uniform float uPixelAngle;
varying vec3 vWorld;
varying vec2 vRest;
varying float vHeight;
const float EARTH_RADIUS = 6371000.0;

void main() {
  vec4 nearPoint = uInvViewProj * vec4(position.xy, -1.0, 1.0);
  vec4 farPoint = uInvViewProj * vec4(position.xy, 1.0, 1.0);
  vec3 ray = normalize(farPoint.xyz / farPoint.w - nearPoint.xyz / nearPoint.w);
  float across = max(length(ray.xz), 1e-6);
  float eye = max(cameraPosition.y, 0.5);
  float dist = uHorizonDistance;
  if (ray.y < 0.0) dist = min(dist, eye / -ray.y * across);
  vec2 rest = cameraPosition.xz + ray.xz / across * dist;
  vec3 toEye = vec3(cameraPosition.x - rest.x, eye, cameraPosition.z - rest.y);
  vec3 p = gerstnerPosition(rest, makeFootprint(toEye, length(toEye) * uPixelAngle * uGridPixels));
  vHeight = p.y;
  vRest = rest;
  p.y -= dist * dist / (2.0 * EARTH_RADIUS);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
${WAVES_GLSL}
${SKY_GLSL}
${NOISE_GLSL}
uniform vec3 uWaterColour;
uniform vec3 uScatterColour;
uniform vec3 uFoamColour;
uniform float uFoamAmount;
uniform float uFoamHeight;
uniform float uCrestHeight;
uniform float uScatterAmount;
uniform vec2 uFoamDrift;
uniform float uGlintStrength;
uniform float uGlintPower;
uniform float uHazeDistance;
uniform float uPixelAngle;
varying vec3 vWorld;
varying vec2 vRest;
varying float vHeight;

float whitecaps(vec2 rest, float height, float footprint) {
  float crest = smoothstep(uFoamHeight * 0.35, uFoamHeight, height);
  vec2 p = rest - uFoamDrift;
  float cover = valueNoise(p * 0.07) * 0.65 + valueNoise(p * 0.8) * 0.35;
  float foam = crest * smoothstep(1.0 - uFoamAmount, 1.0 - uFoamAmount * 0.5, cover);
  return foam * waveFade(3.0, footprint);
}

void main() {
  vec3 toEye = cameraPosition - vWorld;
  float range = length(toEye);
  vec3 v = toEye / range;
  float footprint = range * uPixelAngle;
  vec3 n = gerstnerNormal(vRest, makeFootprint(toEye, footprint));
  float facing = dot(n, v);
  if (facing < 0.02) n = normalize(n + v * (0.02 - facing));
  float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  float sunUp = smoothstep(-0.05, 0.08, uSunDir.y);
  float diffuse = 0.45 + 0.55 * max(dot(n, uSunDir), 0.0) * sunUp;
  float crest = clamp(vHeight / max(uCrestHeight, 0.01), 0.0, 1.0);
  float backlit = 0.4 + 0.6 * max(dot(-v, uSunDir), 0.0);
  vec3 body = uWaterColour * diffuse + uScatterColour * pow(crest, 3.0) * backlit * uScatterAmount * sunUp;
  vec3 col = mix(body, skyColour(r), fresnel);
  float rough = 1.0 + footprint * 0.6;
  col += uSunColour * uGlintStrength / rough * pow(max(dot(r, uSunDir), 0.0), uGlintPower / rough) * sunUp;
  col = mix(col, uFoamColour * diffuse, whitecaps(vRest, vHeight, footprint));
  float haze = 1.0 - exp(-pow(range / uHazeDistance, 1.5));
  gl_FragColor = vec4(mix(col, uHaze, haze), 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Creates the ocean's own uniforms (the sky ones are shared and passed in).
 */
function createOceanUniforms() {
  return {
    uWaves: { value: Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()) },
    uWavePhases: { value: new Float32Array(MAX_WAVES) },
    uWaveCount: { value: 0 },
    uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4()) },
    uRipplePhases: { value: new Float32Array(MAX_RIPPLES) },
    uRippleCount: { value: 0 },
    uInvViewProj: { value: new THREE.Matrix4() },
    uHorizonDistance: { value: 10000 },
    uGridPixels: { value: 4 },
    uPixelAngle: { value: 0.0005 },
    uWaterColour: { value: new THREE.Color() },
    uScatterColour: { value: new THREE.Color() },
    uFoamColour: { value: new THREE.Color() },
    uFoamAmount: { value: 0 },
    uFoamHeight: { value: 1 },
    uCrestHeight: { value: 1 },
    uScatterAmount: { value: 1 },
    uFoamDrift: { value: new THREE.Vector2() },
    uGlintStrength: { value: 1 },
    uGlintPower: { value: 400 },
    uHazeDistance: { value: 12000 },
  };
}

/**
 * Creates the ocean mesh.
 * @param {import('./sky-uniforms.js').SkyUniforms} skyUniforms shared with the sky pass
 * @returns {Ocean}
 */
export function createOcean(skyUniforms) {
  const geometry = new THREE.PlaneGeometry(GRID_SPAN, GRID_SPAN, GRID_COLUMNS, GRID_ROWS);
  geometry.translate(0, -0.1, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...skyUniforms, ...createOceanUniforms() },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'ocean';
  return { mesh, material, waves: [], ripples: [], drift: { x: 0, z: 0 } };
}

/**
 * Packs waves into a vec4 uniform array.
 * @param {THREE.Vector4[]} target
 * @param {import('../core/waves.js').Wave[]} waves
 * @param {number} max
 * @returns {number} how many were written
 */
function packWaves(target, waves, max) {
  if (waves.length > max) throw new Error(`At most ${max} waves fit in the shader, got ${waves.length}`);
  waves.forEach((w, i) => target[i].set(w.dirX, w.dirZ, w.wavelength, w.steepness));
  return waves.length;
}

/**
 * Sets the waves (geometry and normals) and ripples (normals only).
 * @param {Ocean} ocean
 * @param {import('../core/waves.js').Wave[]} waves
 * @param {import('../core/waves.js').Wave[]} ripples
 * @param {number} foamAmount whitecap coverage, 0-1
 * @param {{ x: number, z: number }} drift foam drift, metres per second
 */
export function setOceanWaves(ocean, waves, ripples, foamAmount, drift) {
  const u = ocean.material.uniforms;
  ocean.waves = waves;
  ocean.ripples = ripples;
  ocean.drift = drift;
  u.uWaveCount.value = packWaves(u.uWaves.value, waves, MAX_WAVES);
  u.uRippleCount.value = packWaves(u.uRipples.value, ripples, MAX_RIPPLES);
  u.uFoamAmount.value = foamAmount;
  const crestHeight = waves.reduce((sum, w) => sum + waveAmplitude(w), 0);
  const steepness = waves.reduce((sum, w) => sum + w.steepness, 0);
  u.uCrestHeight.value = Math.max(0.05, crestHeight);
  u.uFoamHeight.value = Math.max(0.1, crestHeight * 0.6);
  u.uScatterAmount.value = Math.min(1, steepness * 4);
}

/**
 * Sets the water colours, glint and haze.
 * @param {Ocean} ocean
 * @param {SeaLook} look
 */
export function setOceanLook(ocean, look) {
  const u = ocean.material.uniforms;
  u.uWaterColour.value.set(look.water);
  u.uScatterColour.value.set(look.scatter);
  u.uFoamColour.value.set(look.foam);
  u.uGlintStrength.value = look.glintStrength;
  u.uGlintPower.value = look.glintPower;
  u.uHazeDistance.value = look.hazeDistance;
}

/**
 * Updates the per-frame uniforms for one camera and viewport.
 * @param {Ocean} ocean
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ width: number, height: number }} viewport drawing-buffer pixels
 * @param {number} t seconds
 */
export function updateOcean(ocean, camera, viewport, t) {
  const u = ocean.material.uniforms;
  camera.updateMatrixWorld();
  u.uInvViewProj.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  u.uHorizonDistance.value = horizonDistance(camera.position.y);
  u.uPixelAngle.value = (camera.fov * DEG) / viewport.height;
  u.uGridPixels.value = Math.max(GRID_SPAN * viewport.width / 2 / GRID_COLUMNS, GRID_SPAN * viewport.height / 2 / GRID_ROWS);
  u.uWavePhases.value.set(computeWavePhases(ocean.waves, t));
  u.uRipplePhases.value.set(computeWavePhases(ocean.ripples, t));
  u.uFoamDrift.value.set(ocean.drift.x * t, ocean.drift.z * t);
}
