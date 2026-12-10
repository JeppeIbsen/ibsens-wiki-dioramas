// @ts-check
/**
 * Shared parts of the sheet views: cells, ship actors that sail straight, and camera poses.
 * Cells are either a true-scale crop of a 1920x1080 frame ('crop', so pixel sizes are exact) or
 * the whole frame shrunk into the cell ('fit').
 */
import { DEG, directionFromBearing } from '../core/compass.js';
import { computeShotPose, pixelsPerMetre, readShot } from '../core/shot-pose.js';
import { createShipActor, fadeRopes, sailShip } from '../render/ships.js';

export const BOARD = { width: 1920, height: 1080 };
/** Ships on the sheets sail this way; shot bearings are taken from it. */
export const SHEET_HEADING = 270;
const SHEET_SPEED = 3;

/**
 * @typedef {object} SheetCell
 * @property {string} id used in the URL to focus the cell
 * @property {string} label
 * @property {'crop' | 'fit'} framing
 * @property {number} x left, board pixels
 * @property {number} y top
 * @property {number} w
 * @property {number} h
 */

/**
 * @typedef {object} SheetView
 * @property {SheetCell[]} cells
 * @property {(t: number, dt: number) => void} update moves the world for one frame
 * @property {(cell: SheetCell, t: number, viewport: { width: number, height: number }) => void} prepare
 *   poses the camera for a cell (its projection is already set) and updates the environment
 */

/**
 * Lays cells out in a grid filling the board.
 * @param {number} rows
 * @param {number} cols
 * @param {(row: number, col: number) => { id: string, label: string, framing: 'crop' | 'fit' }} make
 * @returns {SheetCell[]}
 */
export function layoutCells(rows, cols, make) {
  const w = BOARD.width / cols;
  const h = BOARD.height / rows;
  /** @type {SheetCell[]} */
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) cells.push({ ...make(row, col), x: col * w, y: row * h, w, h });
  }
  return cells;
}

/**
 * A ship actor added to the scene, sailing west from a point.
 * @param {import('three').Scene} scene
 * @param {string} id
 * @param {import('../../assets/ships/ship.js').ShipAsset} asset
 * @param {{ x: number, z: number }} at
 */
export function launchShip(scene, id, asset, at) {
  const actor = createShipActor(id, asset, { x: at.x, z: at.z, headingDeg: SHEET_HEADING, speed: SHEET_SPEED, turnRate: 0 });
  scene.add(actor.compiled.object, actor.wakeView.mesh);
  return actor;
}

/**
 * Sails ships straight on for one frame.
 * @param {import('../render/ships.js').ShipActor[]} actors
 * @param {import('../render/ships.js').Sea} sea
 * @param {number} t
 * @param {number} dt
 */
export function sailStraight(actors, sea, t, dt) {
  for (const actor of actors) sailShip(actor, sea, SHEET_HEADING, t, dt);
}

/**
 * Shows one ship (and its wake) and hides the others.
 * @param {import('../render/ships.js').ShipActor[]} actors
 * @param {string} id
 */
export function showOnlyShip(actors, id) {
  for (const actor of actors) {
    actor.compiled.object.visible = actor.id === id;
    actor.wakeView.mesh.visible = actor.id === id;
  }
}

/**
 * Poses the camera on a ship in a game shot, bearing taken from the sheet heading.
 * @param {import('three').PerspectiveCamera} camera
 * @param {import('../render/ships.js').ShipActor} actor
 * @param {string} kind
 * @param {number} bearingDeg
 * @param {number} t
 */
export function shipShotPose(camera, actor, kind, bearingDeg, t) {
  const shot = readShot([kind, actor.id, { bearingDeg }]);
  const pose = computeShotPose(shot, { x: actor.course.x, y: 0, z: actor.course.z, headingDeg: SHEET_HEADING }, t);
  camera.position.set(pose.position.x, pose.position.y, pose.position.z);
  camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
  fadeRopes(actor, camera);
}

/**
 * Poses the camera close on a point, for inspecting small things (not a game shot).
 * @param {import('three').PerspectiveCamera} camera
 * @param {{ x: number, y: number, z: number }} target
 * @param {number} bearingDeg world bearing from the target to the camera
 * @param {number} distance metres
 */
export function inspectPose(camera, target, bearingDeg, distance) {
  const d = directionFromBearing(bearingDeg, 4);
  camera.position.set(target.x + d.x * distance, target.y + d.y * distance, target.z + d.z * distance);
  camera.lookAt(target.x, target.y + distance * Math.tan(1 * DEG), target.z);
}

/**
 * A ship's length on screen in a game shot at 1080p.
 * @param {import('../../assets/ships/ship.js').ShipAsset} asset
 * @param {string} kind
 */
export function shipPixels(asset, kind) {
  return Math.round(asset.hull.length * pixelsPerMetre(kind, BOARD.height));
}
