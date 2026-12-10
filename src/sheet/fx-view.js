// @ts-check
/**
 * Sheet view "fx": things that come and go on the sea and in the air.
 * Row 1: the floating artefacts beside the Santa María and up close; the light far ahead at night,
 * over the shoulder of someone at her stern rail (true scale, and the whole frame shrunk).
 * Row 2: Pinzón steps to the Pinta's lombard and fires it every 20 s: flash and smoke, by day,
 * by night, up close, and the smoke drifting in the wide shot.
 * Row 3: spray up close; Triana's shout (ink marks) at the Pinta's bow by night and by day; the
 * flock scattering at the report (its band is over the Pinta on every other shot).
 */
import * as THREE from 'three';
import { SETTINGS } from '../../assets/settings.js';
import { planDeck, standHeight } from '../../assets/ships/deck-plan.js';
import { BIRDS, FIGURES, SEA_PROPS, SHIPS } from '../../content/columbus/cast.js';
import { DEG, vectorFromBearing } from '../core/compass.js';
import { orderToPost } from '../core/deck-life.js';
import { glowAt } from '../core/glow.js';
import { ARTEFACT_SPOTS, DEMO_SIGNAL, FLOCK_PASS, flockPassRoute, loopAhead, pointNear } from '../demo.js';
import { boardCrew, drawCrew, stepCrew } from '../render/crew.js';
import { createDrifter, drift } from '../render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { drawFlockActor, releaseFlock } from '../render/flock.js';
import { burst, createFxView, drawFx, lightFx, stepFx } from '../render/fx.js';
import { createGlowView, showGlow } from '../render/glow.js';
import { partInWorld } from '../render/ships.js';
import { gunFired, lombardShot, shoutMarks } from '../render/signals.js';
import { inspectPose, launchShip, layoutCells, sailStraight, shipShotPose } from './common.js';

/**
 * @typedef {object} FxCell
 * @property {string} label
 * @property {string} setting
 * @property {'ship' | 'artefact' | 'shoulder' | 'muzzle' | 'splash'} look
 * @property {string} [ship]
 * @property {string} [kind]
 * @property {number} [deg]
 * @property {boolean} [fit]
 */

/** @type {FxCell[]} */
const CELLS = [
  { label: 'artefacts · medium · Santa María, port beam', setting: 'trade-day', look: 'ship', ship: 'santa-maria', kind: 'medium', deg: 260 },
  { label: 'artefact · inspect 25 m', setting: 'trade-day', look: 'artefact' },
  { label: 'light · night · over the shoulder, Santa María stern', setting: 'trade-night', look: 'shoulder' },
  { label: 'light · night · over the shoulder · whole frame, shrunk', setting: 'trade-night', look: 'shoulder', fit: true },
  { label: 'lombard fires · medium · Pinta, stbd beam', setting: 'trade-day', look: 'ship', ship: 'pinta', kind: 'medium', deg: 95 },
  { label: 'lombard fires · medium · Pinta, stbd beam · night', setting: 'trade-night', look: 'ship', ship: 'pinta', kind: 'medium', deg: 95 },
  { label: 'lombard fires · inspect 30 m', setting: 'trade-day', look: 'muzzle' },
  { label: 'smoke drifts · wide · Pinta, stbd qtr', setting: 'trade-day', look: 'ship', ship: 'pinta', kind: 'wide', deg: 135 },
  { label: 'splash · inspect 25 m', setting: 'trade-day', look: 'splash' },
  { label: 'Triana shouts · medium · Pinta, port bow · night', setting: 'trade-night', look: 'ship', ship: 'pinta', kind: 'medium', deg: 300 },
  { label: 'Triana shouts · medium · Pinta, port bow', setting: 'trade-day', look: 'ship', ship: 'pinta', kind: 'medium', deg: 300 },
  { label: 'birds scatter at the report · medium · Pinta, stbd qtr', setting: 'trade-day', look: 'ship', ship: 'pinta', kind: 'medium', deg: 120 },
];

/** Artefacts here float close beside the ship and come round again quickly. */
const SHEET_SPOTS = ARTEFACT_SPOTS.map((s, i) => ({ ahead: -40 + i * 28, starboard: -18 - i * 9 }));
const SHEET_LOOP = { behind: 60, ahead: 60 };
/** Seconds between cues, and when in the cycle each comes. The firing is timed to the flock. */
const CUES = { light: { every: 30, at: 2 }, fire: { every: 20, at: 16 }, shout: { every: 8, at: 1 }, splash: { every: 3, at: 0.5 } };
/** The flock's band is over the Pinta 20 s into each 40 s pass. */
const SHEET_PASS = { ...FLOCK_PASS, every: 40, ahead: 0 };
const SPLASH_SPOT = { ahead: -6, starboard: -12 };

/**
 * Stands the camera over the shoulder of someone at the starboard rail of the ship's stern deck,
 * looking toward the light (ahead, a little to starboard, clear of the sails).
 * @param {THREE.PerspectiveCamera} camera
 * @param {import('../render/ships.js').ShipActor} ship
 * @param {number} bearingDeg from the ship's heading
 */
function shoulderPose(camera, ship, bearingDeg) {
  const plan = planDeck(ship.asset);
  const post = plan.posts.find((p) => p.id === 'stern') ?? plan.posts[0];
  const rail = plan.posts.filter((p) => p.level === post.level && p.kind === 'rail' && p.x > 0).reduce((a, b) => (b.z > a.z ? b : a));
  const eye = new THREE.Vector3(rail.x + 0.2, standHeight(plan, post.level, rail.z) + 2.2, rail.z + 3);
  ship.compiled.object.updateMatrixWorld();
  ship.compiled.object.localToWorld(eye);
  const ahead = vectorFromBearing(ship.course.headingDeg + bearingDeg);
  camera.position.copy(eye);
  camera.lookAt(eye.x + ahead.x * 1000, eye.y - 1000 * Math.tan(1.5 * DEG), eye.z + ahead.z * 1000);
}

/**
 * Looks at a point on the sea from 25 m, from high enough to stay clear of the waves.
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ x: number, y: number, z: number }} target
 */
function lookDownAt(camera, target) {
  camera.position.set(target.x + 22, target.y + 12, target.z + 4);
  camera.lookAt(target.x, target.y, target.z);
}

/**
 * The artefacts, afloat beside a ship.
 * @param {THREE.Scene} scene
 * @param {import('../render/ships.js').ShipActor} ship
 */
function floatArtefacts(scene, ship) {
  return Object.keys(SEA_PROPS).filter((id) => SEA_PROPS[id].type === 'artefact').map((id, i) => {
    const spot = SHEET_SPOTS[i % SHEET_SPOTS.length];
    const d = createDrifter(id, /** @type {any} */ (SEA_PROPS[id]), { ...pointNear(ship.course, spot.ahead, spot.starboard), headingDeg: i * 67 });
    scene.add(d.compiled.object);
    return { d, spot };
  });
}

/**
 * Whether a cue came due between t - dt and t.
 * @param {{ every: number, at: number }} cue
 * @param {number} t
 * @param {number} dt
 */
function cueDue(cue, t, dt) {
  return Math.floor((t - cue.at) / cue.every) !== Math.floor((t - dt - cue.at) / cue.every);
}

/**
 * Builds the sheet's world: two crewed ships, artefacts, the light, a flock and the effects.
 * @param {THREE.Scene} scene
 */
function buildWorld(scene) {
  const env = createEnvironment(scene);
  applySetting(env, SETTINGS['trade-day']);
  const santaMaria = launchShip(scene, 'santa-maria', SHIPS['santa-maria'], { x: 0, z: 0 });
  const pinta = launchShip(scene, 'pinta', SHIPS.pinta, { x: 0, z: 5000 });
  const crews = { santaMaria: boardCrew(santaMaria, FIGURES, 'crew', 1492), pinta: boardCrew(pinta, FIGURES, 'crew', 1493) };
  const light = createGlowView(/** @type {any} */ (SEA_PROPS.light.settings));
  scene.add(light.points);
  const flock = releaseFlock(scene, BIRDS.flock.settings, BIRDS, flockPassRoute(pinta.course, 0, SHEET_PASS), 21);
  return { env, santaMaria, pinta, crews, light, flock, artefacts: floatArtefacts(scene, santaMaria), fx: createFxView(scene, 5) };
}

/** @typedef {ReturnType<typeof buildWorld>} FxWorld */

/**
 * Starts the cues due this frame: an order to fire, a shout, a splash.
 * @param {FxWorld} w
 * @param {number} t
 * @param {number} dt
 */
function startCues(w, t, dt) {
  if (cueDue(CUES.fire, t, dt)) orderToPost(w.crews.pinta.life, DEMO_SIGNAL.gunner, 'lombard', 'fire', 'linstock');
  if (cueDue(CUES.shout, t, dt)) {
    orderToPost(w.crews.pinta.life, DEMO_SIGNAL.shouter, 'bow', 'point');
    shoutMarks(w.fx, w.crews.pinta, w.pinta, DEMO_SIGNAL.shouter);
  }
  if (cueDue(CUES.splash, t, dt)) {
    const p = pointNear(w.santaMaria.course, SPLASH_SPOT.ahead, SPLASH_SPOT.starboard);
    burst(w.fx, 'splash', [p.x, 0.2, p.z]);
  }
}

/**
 * Moves the world one frame.
 * @param {FxWorld} w
 * @param {number} t
 * @param {number} dt
 */
function stepWorld(w, t, dt) {
  const { env } = w;
  sailStraight([w.santaMaria, w.pinta], { waves: env.ocean.waves, wind: env.wind, foam: env.foam }, t, dt);
  startCues(w, t, dt);
  stepCrew(w.crews.santaMaria, dt);
  if (gunFired(stepCrew(w.crews.pinta, dt), DEMO_SIGNAL.gunner)) lombardShot(w.fx, w.pinta, w.flock, t);
  for (const a of w.artefacts) {
    a.d.place = { ...a.d.place, ...loopAhead(w.santaMaria.course, a.d.place, a.spot, SHEET_LOOP) };
    drift(a.d, env.ocean.waves, env.wind, t, dt);
  }
  w.flock.route = flockPassRoute(w.pinta.course, t, SHEET_PASS);
  stepFx(w.fx, env.wind, dt);
  drawFx(w.fx);
}

/**
 * Poses the camera for a cell.
 * @param {THREE.PerspectiveCamera} camera
 * @param {FxWorld} w
 * @param {FxCell} spec
 * @param {number} t
 */
function poseCamera(camera, w, spec, t) {
  if (spec.look === 'shoulder') return shoulderPose(camera, w.santaMaria, w.light.settings.bearingDeg);
  if (spec.look === 'artefact') return lookDownAt(camera, w.artefacts[1].d.compiled.object.position);
  if (spec.look === 'splash') {
    const p = pointNear(w.santaMaria.course, SPLASH_SPOT.ahead, SPLASH_SPOT.starboard);
    return lookDownAt(camera, { x: p.x, y: 1.5, z: p.z });
  }
  const muzzle = partInWorld(w.pinta, 'muzzle');
  if (spec.look === 'muzzle' && muzzle) return inspectPose(camera, { x: muzzle.at[0], y: muzzle.at[1], z: muzzle.at[2] }, 355, 30);
  shipShotPose(camera, spec.ship === 'pinta' ? w.pinta : w.santaMaria, spec.kind ?? 'medium', spec.deg ?? 260, t);
}

/**
 * Shows the light in the over-the-shoulder cells only, and aims those cells at where it sits.
 * @param {THREE.PerspectiveCamera} camera
 * @param {FxWorld} w
 * @param {FxCell} spec
 * @param {number} t
 */
function placeLight(camera, w, spec, t) {
  const since = ((t - CUES.light.at) % CUES.light.every + CUES.light.every) % CUES.light.every;
  showGlow(w.light, w.santaMaria.course, camera, since);
  const at = w.light.points.position;
  if (spec.look === 'shoulder') camera.lookAt(at.x, at.y - glowAt(w.light.settings, since).lift, at.z);
  else w.light.points.visible = false;
}

/**
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildFxView(stage) {
  const w = buildWorld(stage.scene);
  const cells = layoutCells(3, 4, (row, col) => {
    const spec = CELLS[row * 4 + col];
    return { id: `cell-${row * 4 + col}`, label: spec.label, framing: spec.fit ? 'fit' : 'crop' };
  });
  return {
    cells,
    update(t, dt) {
      stepWorld(w, t, dt);
    },
    prepare(cell, t, viewport) {
      const spec = CELLS[cells.indexOf(cell)] ?? CELLS[0];
      applySetting(w.env, SETTINGS[spec.setting]);
      lightFx(w.fx, spec.setting.endsWith('night'));
      poseCamera(stage.camera, w, spec, t);
      for (const crew of Object.values(w.crews)) drawCrew(crew, stage.camera);
      drawFlockActor(w.flock, t, stage.camera);
      placeLight(stage.camera, w, spec, t);
      updateEnvironment(w.env, stage.camera, viewport, t);
    },
  };
}
