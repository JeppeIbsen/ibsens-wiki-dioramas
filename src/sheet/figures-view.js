// @ts-check
/**
 * Sheet view "figures": the poses in a row on a plain platform, up close and at the true scale
 * of the medium and wide shots. The platform is an inspection stand, not a game object.
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { SETTINGS } from '../../assets/settings.js';
import { CREW_GARMENTS, scaleRig } from '../../assets/figures/figure.js';
import { HAND_PROPS, POSES } from '../../assets/figures/poses.js';
import { advanceMotion, createMotion, jointsNow } from '../core/figure-motion.js';
import { solveFigure } from '../core/pose.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { createFigureView, drawFigures } from '../render/figures.js';
import { inspectPose, layoutCells } from './common.js';
import { readSheetSetting } from './ships-view.js';

const LINEUP = ['idle', 'walk', 'haul', 'point', 'look', 'reach', 'clutch', 'gather', 'fire'];
const HELD = /** @type {Record<string, keyof HAND_PROPS>} */ ({ clutch: 'bird', fire: 'linstock' });
const GAP = 2.2;
const STAND_HEIGHT = 2.2;
/** One-shot poses start again after this many seconds. */
const REPLAY = 5;

/** @typedef {{ label: string, bearingDeg: number, distance: number }} LineupCell */

/** @type {LineupCell[]} */
const CELLS = [
  { label: 'poses · inspect 45 m · side', bearingDeg: 180, distance: 45 },
  { label: 'poses · inspect 45 m · three-quarter', bearingDeg: 140, distance: 45 },
  { label: 'poses · medium scale (340 m) · side', bearingDeg: 180, distance: 340 },
  { label: 'poses · wide scale (850 m) · side', bearingDeg: 180, distance: 850 },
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
  let lineup = createLineup();
  const cells = layoutCells(2, 2, (row, col) => ({ id: `cell-${row * 2 + col}`, label: `${CELLS[row * 2 + col].label} · ${LINEUP.join(', ')}`, framing: 'crop' }));
  return {
    cells,
    update(t, dt) {
      lineup = lineup.map((f) => ({ ...f, motion: POSES[f.pose].loop || f.motion.clock < REPLAY ? advanceMotion(f.motion, POSES, dt).motion : createMotion(f.pose) }));
    },
    prepare(cell, t, viewport) {
      const spec = CELLS[cells.indexOf(cell)] ?? CELLS[0];
      inspectPose(stage.camera, { x: 0, y: STAND_HEIGHT + 0.9, z: 0 }, spec.bearingDeg, spec.distance);
      drawFigures(view, lineup.map((f) => ({
        shape: solveFigure(rig, jointsNow(f.motion, POSES)), at: f.at, facingDeg: 90,
        paints: { skin: 'skin-crew', garment: f.garment, hose: 'hose' }, held: HELD[f.pose] ? HAND_PROPS[HELD[f.pose]] : null,
      })), stage.camera);
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}
