// @ts-check
/**
 * Draws effect particles (core/particles.js) as instanced quads: soft puffs of smoke, a flash
 * added on top, discs of spray, and ink strokes of fixed pixel size around a point, drawn over
 * everything with a paper-coloured halo so they read on a night sky too. Smoke is dimmed by the
 * light of the setting and lit up while a flash burns. One mesh per layer: blended, added, and
 * over everything (ink).
 */
import * as THREE from 'three';
import { FX } from '../../assets/fx.js';
import { PALETTE } from '../../assets/palette.js';
import { createRandom } from '../core/rng.js';
import { emitBurst, particleLook, stepParticles } from '../core/particles.js';

/**
 * @typedef {object} FxView
 * @property {import('../core/particles.js').Particle[]} particles
 * @property {() => number} random
 * @property {Record<'normal' | 'add' | 'over', THREE.Mesh>} meshes
 * @property {{ uLight: { value: number }, uFlash: { value: number } }} uniforms
 * @property {number} capacity per mesh
 * @property {Map<string, () => [number, number, number] | null>} anchors moving points bursts stay at
 */

/** How lit smoke and spray are at night, against 1 by day. */
const NIGHT_LIGHT = 0.22;

const VERTEX = /* glsl */ `
#define STROKE_WIDTH 5.0
attribute vec3 aCentre;
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColour;
attribute float aAngle;
attribute float aRadius;
attribute float aShape;
uniform vec2 uViewport;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
varying float vShape;
void main() {
  vUv = position.xy;
  vAlpha = aAlpha;
  vColour = aColour;
  vShape = aShape;
  vec4 mv = modelViewMatrix * vec4( aCentre, 1.0 );
  if ( aShape < 1.5 ) {
    float c = cos( aAngle ), s = sin( aAngle );
    mv.xy += mat2( c, s, -s, c ) * position.xy * aSize;
    gl_Position = projectionMatrix * mv;
  } else {
    vec4 clip = projectionMatrix * mv;
    vec2 dir = vec2( cos( aAngle ), sin( aAngle ) );
    // across = dir turned clockwise, so the quad keeps its winding and is not culled
    vec2 px = dir * ( aRadius + ( position.y + 0.5 ) * aSize ) + vec2( dir.y, -dir.x ) * position.x * STROKE_WIDTH;
    clip.xy += px * 2.0 / uViewport * clip.w;
    gl_Position = clip;
  }
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uHalo;
uniform float uLight;
uniform float uFlash;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
varying float vShape;
void main() {
  float a = vAlpha;
  vec3 c = vColour;
  if ( vShape < 0.5 ) {
    a *= 1.0 - smoothstep( 0.15, 1.0, length( vUv ) * 2.0 );
    c *= clamp( uLight + uFlash, 0.0, 1.2 );
  } else if ( vShape < 1.5 ) {
    if ( length( vUv ) > 0.5 ) discard;
    c *= clamp( uLight + uFlash, 0.0, 1.2 );
  } else {
    float d = abs( vUv.x ) * 2.0;
    c = mix( vColour, uHalo, smoothstep( 0.3, 0.5, d ) );
    a *= 1.0 - smoothstep( 0.8, 1.0, d );
  }
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( c, a );
  #include <colorspace_fragment>
}
`;

const SHAPES = { soft: 0, disc: 1, stroke: 2 };
/** Recipe colours, made once. */
const COLOURS = new Map(Object.values(FX).map((r) => [r.colour, new THREE.Color(PALETTE[r.colour])]));
const VIEWPORT = new THREE.Vector4();

/**
 * Instanced quads with room for `capacity` particles.
 * @param {number} capacity
 */
function createParticleGeometry(capacity) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of /** @type {[string, number][]} */ ([['aCentre', 3], ['aSize', 1], ['aAlpha', 1], ['aColour', 3], ['aAngle', 1], ['aRadius', 1], ['aShape', 1]])) {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
  }
  geometry.instanceCount = 0;
  return geometry;
}

/**
 * One particle mesh with its blending.
 * @param {number} capacity
 * @param {THREE.Blending} blending
 * @param {Record<string, { value: unknown }>} shared
 * @param {boolean} [over] drawn over everything
 */
function createParticleMesh(capacity, blending, shared, over = false) {
  const uViewport = { value: new THREE.Vector2(1920, 1080) };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: !over, blending,
    uniforms: { ...shared, uViewport, uHalo: { value: new THREE.Color(PALETTE['ink-halo']) } },
  });
  const mesh = new THREE.Mesh(createParticleGeometry(capacity), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = over ? 20 : 10;
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(VIEWPORT);
    uViewport.value.set(VIEWPORT.z, VIEWPORT.w);
  };
  return mesh;
}

/**
 * Builds the effects layer and adds it to the scene.
 * @param {THREE.Scene} scene
 * @param {number} seed
 * @param {number} [capacity] particles per mesh
 * @returns {FxView}
 */
export function createFxView(scene, seed, capacity = 512) {
  const uniforms = { uLight: { value: 1 }, uFlash: { value: 0 } };
  const meshes = {
    normal: createParticleMesh(capacity, THREE.NormalBlending, uniforms),
    add: createParticleMesh(capacity, THREE.AdditiveBlending, uniforms),
    over: createParticleMesh(capacity, THREE.NormalBlending, uniforms, true),
  };
  scene.add(meshes.normal, meshes.add, meshes.over);
  return { particles: [], random: createRandom(seed), meshes, uniforms, capacity, anchors: new Map() };
}

/**
 * Starts a burst of an effect.
 * @param {FxView} view
 * @param {string} kind a key of FX
 * @param {[number, number, number]} at
 * @param {[number, number, number]} [dir] unit; default straight up
 * @param {{ key: string, locate: () => [number, number, number] | null }} [anchor] a moving
 *   point the burst stays at, e.g. a sailor's head
 */
export function burst(view, kind, at, dir = [0, 1, 0], anchor) {
  if (anchor) view.anchors.set(anchor.key, anchor.locate);
  emitBurst(view.particles, FX, kind, at, dir, view.random, anchor?.key ?? null);
}

/**
 * Where the anchors of live particles are now; forgets the rest.
 * @param {FxView} view
 */
function locateAnchors(view) {
  const used = new Set(view.particles.map((p) => p.anchor).filter((k) => k !== null));
  /** @type {Map<string, [number, number, number]>} */
  const at = new Map();
  for (const [key, locate] of view.anchors) {
    const p = used.has(key) ? locate() : null;
    if (p) at.set(key, p);
    else view.anchors.delete(key);
  }
  return at;
}

/**
 * Moves the effects on by dt.
 * @param {FxView} view
 * @param {{ x: number, z: number }} wind
 * @param {number} dt
 */
export function stepFx(view, wind, dt) {
  stepParticles(view.particles, FX, wind, dt, locateAnchors(view));
  view.uniforms.uFlash.value = Math.min(1, view.particles.filter((p) => p.kind === 'flash').length / FX.flash.count);
}

/**
 * Dims smoke and spray at night.
 * @param {FxView} view
 * @param {boolean} night
 */
export function lightFx(view, night) {
  view.uniforms.uLight.value = night ? NIGHT_LIGHT : 1;
}

/**
 * Writes one particle into the next instance of a mesh's geometry.
 * @param {THREE.InstancedBufferGeometry} g
 * @param {import('../core/particles.js').Particle} p
 */
function writeParticle(g, p) {
  const r = FX[p.kind];
  const look = particleLook(p, r);
  const c = COLOURS.get(r.colour) ?? new THREE.Color();
  const i = g.instanceCount++;
  /** @param {string} name @param {number[]} values */
  const put = (name, values) => /** @type {THREE.InstancedBufferAttribute} */ (g.getAttribute(name)).array.set(values, i * values.length);
  put('aCentre', p.at); put('aSize', [look.size]); put('aAlpha', [look.alpha]); put('aColour', [c.r, c.g, c.b]);
  put('aAngle', [p.angle]); put('aRadius', [look.radius]); put('aShape', [SHAPES[r.shape]]);
}

/**
 * Hands this frame's particles to the GPU.
 * @param {FxView} view
 */
export function drawFx(view) {
  const geometries = /** @type {Record<string, THREE.InstancedBufferGeometry>} */ ({});
  for (const [layer, mesh] of Object.entries(view.meshes)) {
    geometries[layer] = /** @type {THREE.InstancedBufferGeometry} */ (mesh.geometry);
    geometries[layer].instanceCount = 0;
  }
  for (const p of view.particles) {
    const g = geometries[FX[p.kind].layer];
    if (g.instanceCount < view.capacity) writeParticle(g, p);
  }
  for (const g of Object.values(geometries)) for (const name of Object.keys(g.attributes)) if (name !== 'position') g.getAttribute(name).needsUpdate = true;
}
