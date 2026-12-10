// @ts-check
/**
 * Sheet view "figures". Top row: the poses in a row on a plain inspection stand, up close and at
 * the true scale of the medium and wide shots. Second row: crews at work on deck in game shots
 * (does the crew read as busy?). Third row: the flock passing over the Santa María and over the
 * fleet; one cell shows a whole medium frame shrunk, one looks at a few birds up close.
 * ?setting= picks the light.
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { SETTINGS } from '../../assets/settings.js';
import { CREW_GARMENTS, scaleRig } from '../../assets/figures/figure.js';
import { HAND_PROPS, POSES } from '../../assets/figures/poses.js';
import { BIRDS, FIGURES, SHIPS } from '../../content/columbus/cast.js';
import { advanceMotion, createMotion, jointsNow } from '../core/figure-motion.js';
import { solveFigure } from '../core/pose.js';
import { DEMO_FLEET, FLOCK_PASS, flockPassRoute } from '../demo.js';
import { placeBirds } from '../core/flock.js';
import { boardCrew, drawCrew, stepCrew } from '../render/crew.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { createFigureView, drawFigures } from '../render/figures.js';
import { drawFlockActor, releaseFlock } from '../render/flock.js';
import { inspectPose, launchShip, layoutCells, sailStraight, shipShotPose } from './common.js';
import { readSheetSetting } from './ships-view.js';

const LINEUP = ['idle', 'walk', 'haul', 'point', 'look', 'reach', 'clutch', 'gather', 'fire'];
const HELD = /** @type {Record<string, keyof HAND_PROPS>} */ ({ clutch: 'bird', fire: 'linstock' });
const GAP = 2.2;
const STAND_HEIGHT = 2.2;
/** One-shot poses start again after this many seconds. */
const REPLAY = 5;
/** Single ships sail far from the stand and from the formation. */
const SINGLE_Z = 6000;
const FORMATION_Z = 12000;
/** The sheet's flock passes every 40 s, so a pass is under way soon after loading. */
const SHEET_PASS = { ...FLOCK_PASS, every: 40 };

/**
 * @typedef {object} FigureCell a cell shows the line-up, one ship, the formation ('fleet'), or birds up close
 * @property {string} label
 * @property {{ bearingDeg: number, distance: number }} [lineup]
 * @property {string} [ship]
 * @property {string} [kind] shot kind
 * @property {number} [deg] shot bearing
 * @property {boolean} [fit] the whole frame shrunk into the cell
 * @property {boolean} [birds] look at a few birds from 40 m
 */

/** @type {FigureCell[]} */
const CELLS = [
  { label: 'poses · inspect 45 m · side', lineup: { bearingDeg: 180, distance: 45 } },
  { label: 'poses · inspect 45 m · three-quarter', lineup: { bearingDeg: 140, distance: 45 } },
  { label: 'poses · medium scale · side', lineup: { bearingDeg: 180, distance: 340 } },
  { label: 'poses · wide scale · side', lineup: { bearingDeg: 180, distance: 850 } },
  { label: 'Santa María · close · port beam', ship: 'santa-maria', kind: 'close', deg: 250 },
  { label: 'Santa María · medium · port bow', ship: 'santa-maria', kind: 'medium', deg: 300 },
  { label: 'Pinta · medium · port qtr', ship: 'pinta', kind: 'medium', deg: 220 },
  { label: 'Santa María · wide · port beam', ship: 'santa-maria', kind: 'wide', deg: 250 },
  { label: 'flock · medium · Santa María, port beam', ship: 'santa-maria', kind: 'medium', deg: 250 },
  { label: 'flock · wide · fleet, port qtr', ship: 'fleet', kind: 'wide', deg: 215 },
  { label: 'flock · medium · whole frame, shrunk', ship: 'santa-maria', kind: 'medium', deg: 250, fit: true },
  { label: 'flock · inspect 40 m', birds: true },
];

/**
 * The inspection stand the line-up stands on.
 * @param {THREE.Scene} scene
 */
function buildStand(scene) {
  const width = LINEUP.length * GAP + 1;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, 3), new THREE.MeshLambertMaterial({ color: PALETTE.deck }));
  mesh.position.set(0, STAND_HEIGHT - 0.2, 0);
  scene.add(mesh);
  return mesh;
}

/**
 * One figure per pose, facing +x, with its motion.
 * @returns {{ pose: string, at: [number, number, number], garment: string, motion: import('../core/figure-motion.js').FigureMotion }[]}
 */
function createLineup() {
  return LINEUP.map((pose, i) => ({
    pose, at: [(i - (LINEUP.length - 1) / 2) * GAP, STAND_HEIGHT, 0], garment: CREW_GARMENTS[i % CREW_GARMENTS.length], motion: createMotion(pose),
  }));
}

/**
 * Ships with crews: one of each for close looks, and the crossing's formation.
 * @param {THREE.Scene} scene
 */
function launchCrewedShips(scene) {
  const singles = ['santa-maria', 'pinta'].map((id, i) => launchShip(scene, id, SHIPS[id], { x: 0, z: SINGLE_Z + i * 4000 }));
  const formation = DEMO_FLEET.map((slot) => launchShip(scene, slot.id, SHIPS[slot.id], { x: -slot.ahead, z: FORMATION_Z - slot.starboard }));
  const crews = [...singles, ...formation].map((ship, i) => boardCrew(ship, FIGURES, 'crew', 1492 + i * 31));
  const flocks = [singles[0], formation[0]].map((ship, i) => ({ ship, flock: releaseFlock(scene, BIRDS.flock.settings, BIRDS, flockPassRoute(ship.course, 0, SHEET_PASS), 7 + i) }));
  return { singles, formation, crews, flocks };
}

/**
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildFiguresView(stage) {
  const env = createEnvironment(stage.scene);
  applySetting(env, SETTINGS[readSheetSetting()]);
  buildStand(stage.scene);
  const view = createFigureView(LINEUP.length);
  stage.scene.add(view.group);
  const rig = scaleRig(1.7);
  const { singles, formation, crews, flocks } = launchCrewedShips(stage.scene);
  let lineup = createLineup();
  const cells = layoutCells(3, 4, (row, col) => {
    const spec = CELLS[row * 4 + col];
    return { id: `cell-${row * 4 + col}`, label: spec.label, framing: spec.fit ? 'fit' : 'crop' };
  });
  return {
    cells,
    update(t, dt) {
      lineup = lineup.map((f) => ({ ...f, motion: POSES[f.pose].loop || f.motion.clock < REPLAY ? advanceMotion(f.motion, POSES, dt).motion : createMotion(f.pose) }));
      sailStraight([...singles, ...formation], { waves: env.ocean.waves, wind: env.wind, foam: env.foam }, t, dt);
      for (const crew of crews) stepCrew(crew, dt);
      for (const f of flocks) f.flock.route = flockPassRoute(f.ship.course, t, SHEET_PASS);
    },
    prepare(cell, t, viewport) {
      const spec = CELLS[cells.indexOf(cell)] ?? CELLS[0];
      if (spec.lineup) inspectPose(stage.camera, { x: 0, y: STAND_HEIGHT + 0.9, z: 0 }, spec.lineup.bearingDeg, spec.lineup.distance);
      else if (spec.birds) inspectPose(stage.camera, placeBirds(flocks[0].flock.birds, flocks[0].flock.route, [], t)[0], 200, 40);
      else {
        const ship = spec.ship === 'fleet' ? formation[0] : singles.find((s) => s.id === spec.ship) ?? singles[0];
        shipShotPose(stage.camera, ship, spec.kind ?? 'medium', spec.deg ?? 250, t);
      }
      drawFigures(view, lineup.map((f) => ({
        shape: solveFigure(rig, jointsNow(f.motion, POSES)), at: f.at, facingDeg: 90,
        paints: { skin: 'skin-crew', garment: f.garment, hose: 'hose' }, held: HELD[f.pose] ? HAND_PROPS[HELD[f.pose]] : null,
      })), stage.camera);
      for (const crew of crews) drawCrew(crew, stage.camera);
      for (const f of flocks) drawFlockActor(f.flock, t, stage.camera);
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}
