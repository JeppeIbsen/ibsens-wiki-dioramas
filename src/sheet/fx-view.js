// @ts-check
/**
 * Sheet view "fx": things on the sea and in the air that come and go. Top row: the floating
 * artefacts beside the Santa María and up close, and the light far ahead at night, over the
 * shoulder of whoever stands at her stern (true scale, and the whole frame shrunk).
 */
import * as THREE from 'three';
import { SETTINGS } from '../../assets/settings.js';
import { planDeck, standHeight } from '../../assets/ships/deck-plan.js';
import { FIGURES, SEA_PROPS, SHIPS } from '../../content/columbus/cast.js';
import { DEG, vectorFromBearing } from '../core/compass.js';
import { glowAt } from '../core/glow.js';
import { ARTEFACT_SPOTS, loopAhead, pointNear } from '../demo.js';
import { boardCrew, drawCrew, stepCrew } from '../render/crew.js';
import { createDrifter, drift } from '../render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { createGlowView, showGlow } from '../render/glow.js';
import { launchShip, layoutCells, sailStraight, shipShotPose, showOnlyShip } from './common.js';

/**
 * @typedef {object} FxCell
 * @property {string} label
 * @property {string} setting
 * @property {'ship' | 'artefact' | 'shoulder'} look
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
];

/** Artefacts here float close beside the ship and come round again quickly. */
const SHEET_SPOTS = ARTEFACT_SPOTS.map((s, i) => ({ ahead: -40 + i * 28, starboard: -18 - i * 9 }));
const SHEET_LOOP = { behind: 60, ahead: 60 };
/** The light shows for most of every 30 s. */
const LIGHT_CYCLE = 30;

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
 * @param {THREE.Vector3} target
 */
function lookDownAt(camera, target) {
  camera.position.set(target.x + 22, target.y + 12, target.z + 4);
  camera.lookAt(target);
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
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildFxView(stage) {
  const env = createEnvironment(stage.scene);
  applySetting(env, SETTINGS['trade-day']);
  const ship = launchShip(stage.scene, 'santa-maria', SHIPS['santa-maria'], { x: 0, z: 0 });
  const crew = boardCrew(ship, FIGURES, 'crew', 1492);
  const artefacts = floatArtefacts(stage.scene, ship);
  const light = createGlowView(/** @type {any} */ (SEA_PROPS.light.settings));
  stage.scene.add(light.points);
  const cells = layoutCells(1, 4, (row, col) => ({ id: `cell-${col}`, label: CELLS[col].label, framing: CELLS[col].fit ? 'fit' : 'crop' }));
  return {
    cells,
    update(t, dt) {
      sailStraight([ship], { waves: env.ocean.waves, wind: env.wind, foam: env.foam }, t, dt);
      stepCrew(crew, dt);
      for (const a of artefacts) {
        a.d.place = { ...a.d.place, ...loopAhead(ship.course, a.d.place, a.spot, SHEET_LOOP) };
        drift(a.d, env.ocean.waves, env.wind, t, dt);
      }
    },
    prepare(cell, t, viewport) {
      const spec = CELLS[cells.indexOf(cell)] ?? CELLS[0];
      applySetting(env, SETTINGS[spec.setting]);
      showOnlyShip([ship], ship.id);
      if (spec.look === 'shoulder') shoulderPose(stage.camera, ship, light.settings.bearingDeg);
      else if (spec.look === 'artefact') lookDownAt(stage.camera, artefacts[1].d.compiled.object.position);
      else shipShotPose(stage.camera, ship, spec.kind ?? 'medium', spec.deg ?? 260, t);
      drawCrew(crew, stage.camera);
      const since = (t % LIGHT_CYCLE) - 2;
      showGlow(light, ship.course, stage.camera, since);
      if (spec.look === 'shoulder') stage.camera.lookAt(light.points.position.clone().setY(light.points.position.y - glowAt(light.settings, since).lift));
      if (spec.setting !== 'trade-night') light.points.visible = false;
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}
