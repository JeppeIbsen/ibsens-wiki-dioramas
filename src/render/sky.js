// @ts-check
/**
 * The sky: a full-screen pass drawn first, behind everything. Each pixel's ray gets the shared
 * sky colour, plus the sun's disc and a few shallow cumulus by day, and stars with the North Star
 * at night. No moon is drawn: no source states one (ocean-sky.md).
 */
import * as THREE from 'three';
import { MAX_CLOUDS, measureCloudBox, scatterClouds } from '../core/clouds.js';
import { DEG } from '../core/compass.js';
import { NOISE_GLSL } from './glsl/noise.glsl.js';
import { SKY_GLSL } from './glsl/sky.glsl.js';

/**
 * @typedef {object} HeavensLook what only the sky pass draws
 * @property {number} clouds cloud cover, 0-1
 * @property {string} cloudLight sRGB hex, sunlit side
 * @property {string} cloudShade sRGB hex, underside
 * @property {number} stars star brightness, 0 by day
 */

/**
 * @typedef {object} Sky
 * @property {THREE.Mesh} mesh
 * @property {THREE.ShaderMaterial} material
 * @property {import('../core/clouds.js').Cloud[]} clouds
 */

const VERTEX_SHADER = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
${SKY_GLSL}
${NOISE_GLSL}
uniform mat4 uInvViewProj;
uniform float uPixelAngle;
#define MAX_CLOUDS ${MAX_CLOUDS}
uniform vec4 uClouds[MAX_CLOUDS];     // bearing, base elevation, top elevation, half width (radians)
uniform vec2 uCloudShapes[MAX_CLOUDS]; // noise seed, haze 0-1
uniform int uCloudCount;
uniform vec3 uCloudLight;
uniform vec3 uCloudShade;
uniform float uStars;
uniform vec3 uNorthStar;
varying vec2 vNdc;
const float PI = 3.141592653589793;
const float STAR_CELLS = 120.0;

vec3 viewRay() {
  vec4 a = uInvViewProj * vec4(vNdc, -1.0, 1.0);
  vec4 b = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  return normalize(b.xyz / b.w - a.xyz / a.w);
}

vec4 cloudPuff(int i, float bearing, float elevation) {
  vec4 c = uClouds[i];
  float u = (mod(bearing - c.x + PI, 2.0 * PI) - PI) / c.w;
  float v = (elevation - c.y) / (c.z - c.y);
  if (abs(u) > 1.0 || v < 0.0 || v > 1.3) return vec4(0.0);
  vec2 shape = uCloudShapes[i];
  float n = fbm(vec2(u * 2.2, v * 1.8) + shape.x);
  float dome = 1.0 - length(vec2(u, v * 0.9));
  float density = smoothstep(0.0, 0.12, dome + (n - 0.5) * 0.7) * smoothstep(0.0, 0.03, v);
  float lit = smoothstep(-0.1, 0.9, v + (n - 0.5) * 0.5);
  vec3 col = mix(uCloudShade, uCloudLight, lit);
  return vec4(mix(col, uHaze, shape.y), density);
}

vec4 cloudLayer(vec3 dir) {
  if (dir.y < 0.0) return vec4(0.0);
  float bearing = atan(dir.x, -dir.z);
  float elevation = asin(clamp(dir.y, -1.0, 1.0));
  vec4 sum = vec4(0.0);
  for (int i = 0; i < MAX_CLOUDS; i++) {
    if (i >= uCloudCount) break;
    vec4 puff = cloudPuff(i, bearing, elevation);
    sum.rgb = mix(sum.rgb, puff.rgb, puff.a * (1.0 - sum.a) / max(sum.a + puff.a * (1.0 - sum.a), 1e-4));
    sum.a += puff.a * (1.0 - sum.a);
  }
  return sum;
}

float starAt(vec2 sph, vec2 centre, float size) {
  vec2 d = (sph - centre) * vec2(cos(sph.y), 1.0);
  return 1.0 - smoothstep(0.5 * size, 1.5 * size, length(d));
}

float starField(vec3 dir) {
  if (dir.y < 0.0 || uStars <= 0.0) return 0.0;
  vec2 sph = vec2(atan(dir.x, -dir.z), asin(clamp(dir.y, -1.0, 1.0)));
  vec2 cell = floor(sph * STAR_CELLS);
  vec2 centre = (cell + 0.2 + 0.6 * hash22(cell)) / STAR_CELLS;
  float present = step(0.93, hash12(cell + 7.0));
  float brightness = mix(0.25, 1.0, pow(hash12(cell + 3.0), 3.0));
  float star = present * brightness * starAt(sph, centre, uPixelAngle);
  float northStar = 1.0 - smoothstep(0.7 * uPixelAngle, 2.0 * uPixelAngle, acos(clamp(dot(dir, uNorthStar), -1.0, 1.0)));
  return max(star, northStar) * uStars * smoothstep(0.0, 0.12, dir.y);
}

void main() {
  vec3 dir = viewRay();
  vec3 col = skyColour(dir);
  float sunAngle = acos(clamp(dot(dir, uSunDir), -1.0, 1.0));
  float disc = 1.0 - smoothstep(0.0047 - uPixelAngle, 0.0047 + uPixelAngle, sunAngle);
  col = mix(col, uSunColour * 1.6, disc * uSunHalo * smoothstep(-0.01, 0.01, dir.y));
  vec4 cloud = cloudLayer(dir);
  col = mix(col, cloud.rgb, cloud.a);
  col += vec3(0.85, 0.9, 1.0) * starField(dir) * (1.0 - cloud.a);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Creates the sky pass.
 * @param {import('./sky-uniforms.js').SkyUniforms} skyUniforms shared with the ocean
 * @returns {Sky}
 */
export function createSky(skyUniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...skyUniforms,
      uInvViewProj: { value: new THREE.Matrix4() },
      uPixelAngle: { value: 0.0005 },
      uClouds: { value: Array.from({ length: MAX_CLOUDS }, () => new THREE.Vector4()) },
      uCloudShapes: { value: Array.from({ length: MAX_CLOUDS }, () => new THREE.Vector2()) },
      uCloudCount: { value: 0 },
      uCloudLight: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uStars: { value: 0 },
      uNorthStar: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky';
  return { mesh, material, clouds: [] };
}

/** Seed for where the clouds stand; the same sky every time. */
const CLOUD_SEED = 1012;
/** Distance at which a cloud is about two thirds hidden by haze, metres. */
const CLOUD_HAZE = 30000;

/**
 * Sets clouds and stars, and where the North Star stands.
 * @param {Sky} sky
 * @param {HeavensLook} look
 * @param {{ x: number, y: number, z: number }} northStar unit vector
 */
export function setHeavens(sky, look, northStar) {
  const u = sky.material.uniforms;
  sky.clouds = scatterClouds(look.clouds, CLOUD_SEED);
  u.uCloudCount.value = sky.clouds.length;
  u.uCloudLight.value.set(look.cloudLight);
  u.uCloudShade.value.set(look.cloudShade);
  u.uStars.value = look.stars;
  u.uNorthStar.value.set(northStar.x, northStar.y, northStar.z).normalize();
}

/**
 * Writes each cloud's box on the sky, as seen from the camera after drifting.
 * @param {Sky} sky
 * @param {{ x: number, z: number }} drift metres the clouds have moved
 * @param {{ x: number, z: number }} eye
 */
function placeClouds(sky, drift, eye) {
  const u = sky.material.uniforms;
  sky.clouds.forEach((cloud, i) => {
    const box = measureCloudBox(cloud, drift, eye);
    u.uClouds.value[i].set(box.bearing, box.baseElevation, box.topElevation, box.halfWidth);
    u.uCloudShapes.value[i].set(cloud.seed, 1 - Math.exp(-((box.distance / CLOUD_HAZE) ** 2)));
  });
}

/**
 * Updates the per-frame uniforms for one camera and viewport.
 * @param {Sky} sky
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ width: number, height: number }} viewport drawing-buffer pixels
 * @param {{ x: number, z: number }} cloudDrift metres the clouds have moved
 */
export function updateSky(sky, camera, viewport, cloudDrift) {
  const u = sky.material.uniforms;
  camera.updateMatrixWorld();
  u.uInvViewProj.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  u.uPixelAngle.value = (camera.fov * DEG) / viewport.height;
  placeClouds(sky, cloudDrift, { x: camera.position.x, z: camera.position.z });
}
