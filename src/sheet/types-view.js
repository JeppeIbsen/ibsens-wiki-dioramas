// @ts-check
/**
 * Sheet view "types": what the ships sheet does not show. Top row: the caravel samples (mixed
 * rig, caravela redonda) in the medium shot. Bottom row: the Santa María in the rare close shot,
 * the Pinta's lombard at true scale and up close, and the two flags up close. "Up close" cells
 * are inspection views, not game shots.
 */
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { SETTINGS } from '../../assets/settings.js';
import { PROPS, SAMPLES, SHIPS } from '../../content/columbus/cast.js';
import { walkParts } from '../kit/part.js';
import { compileParts } from '../render/compile.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { createJointStates, moveJoints } from '../render/joints.js';
import { SHEET_HEADING, inspectPose, launchShip, layoutCells, sailStraight, shipPixels, shipShotPose, showOnlyShip } from './common.js';
import { readSheetSetting } from './ships-view.js';

/** @typedef {{ label: string, ship?: string, kind?: string, deg?: number, look?: 'lombard' | 'royal-flag' | 'captains-flag' }} TypeCell */

/** @type {TypeCell[]} */
const CELLS = [
  { label: 'caravel, mixed · medium · stbd qtr', ship: 'caravel-mixed', kind: 'medium', deg: 135 },
  { label: 'caravel, mixed · medium · port beam', ship: 'caravel-mixed', kind: 'medium', deg: 260 },
  { label: 'caravel, mixed · medium · port bow', ship: 'caravel-mixed', kind: 'medium', deg: 320 },
  { label: 'redonda · medium · stbd qtr', ship: 'caravel-redonda', kind: 'medium', deg: 135 },
  { label: 'redonda · medium · port beam', ship: 'caravel-redonda', kind: 'medium', deg: 260 },
  { label: 'redonda · medium · port bow', ship: 'caravel-redonda', kind: 'medium', deg: 320 },
  { label: `Santa María · close · port beam · ${shipPixels(SHIPS['santa-maria'], 'close')} px`, ship: 'santa-maria', kind: 'close', deg: 260 },
  { label: 'Santa María · close · stbd bow', ship: 'santa-maria', kind: 'close', deg: 40 },
  { label: 'Pinta · medium · stbd bow (lombard)', ship: 'pinta', kind: 'medium', deg: 40 },
  { label: 'lombard · inspect, 20 m', ship: 'pinta', look: 'lombard' },
  { label: 'royal flag · inspect, 14 m', look: 'royal-flag' },
  { label: "captains' flag · inspect, 14 m", look: 'captains-flag' },
];

const SPACING = 4000;
const FLAG_BASE = 1.2;

/**
 * The lombard's place in the Pinta's frame.
 * @returns {THREE.Vector3}
 */
function lombardMount() {
  let at = new THREE.Vector3();
  walkParts(SHIPS.pinta.root, (p) => { if (p.name === 'lombard-mount') at = new THREE.Vector3(p.at[0], p.at[1] + 0.95, p.at[2]); });
  return at;
}

/**
 * Stands the flags far from the ships, each with its joints.
 * @param {THREE.Scene} scene
 */
function raiseFlags(scene) {
  return Object.entries(PROPS).map(([id, asset], i) => {
    const compiled = compileParts(asset.root, PALETTE);
    compiled.object.position.set(i * 500, FLAG_BASE, -SPACING);
    scene.add(compiled.object);
    return { id, compiled, joints: createJointStates(compiled) };
  });
}

/**
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildTypesView(stage) {
  const env = createEnvironment(stage.scene);
  applySetting(env, SETTINGS[readSheetSetting()]);
  const fleet = { ...SAMPLES, 'santa-maria': SHIPS['santa-maria'], 'pinta': SHIPS.pinta };
  const actors = Object.entries(fleet).map(([id, asset], i) => launchShip(stage.scene, id, asset, { x: 0, z: i * SPACING }));
  const flags = raiseFlags(stage.scene);
  const mount = lombardMount();
  const cells = layoutCells(2, 6, (row, col) => ({ id: `cell-${row * 6 + col}`, label: CELLS[row * 6 + col].label, framing: 'crop' }));
  return {
    cells,
    update(t, dt) {
      sailStraight(actors, { waves: env.ocean.waves, wind: env.wind, foam: env.foam }, t, dt);
      for (const f of flags) moveJoints(f.joints, env.wind, 0, dt);
    },
    prepare(cell, t, viewport) {
      const spec = CELLS[cells.indexOf(cell)] ?? CELLS[0];
      showOnlyShip(actors, spec.ship ?? '');
      for (const f of flags) f.compiled.object.visible = f.id === spec.look;
      const actor = actors.find((a) => a.id === spec.ship);
      if (spec.look === 'lombard' && actor) inspectPose(stage.camera, actor.compiled.object.localToWorld(mount.clone()), SHEET_HEADING + 50, 20);
      else if (spec.look && !actor) inspectFlag(stage.camera, flags.find((f) => f.id === spec.look)?.compiled.object);
      else if (actor) shipShotPose(stage.camera, actor, spec.kind ?? 'medium', spec.deg ?? 0, t);
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}

/**
 * Looks at a flag's cloth square on: from the south-east, across the north-east wind that
 * blows it toward the south-west.
 * @param {THREE.PerspectiveCamera} camera
 * @param {THREE.Object3D | undefined} flag
 */
function inspectFlag(camera, flag) {
  if (!flag) return;
  inspectPose(camera, { x: flag.position.x - 0.5, y: flag.position.y + 2.4, z: flag.position.z + 0.5 }, 135, 14);
}
