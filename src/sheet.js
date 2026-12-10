// @ts-check
/**
 * The contact sheet: sheet.html?view=<name> shows assets and settings at fixed seeds on an exact
 * 1920x1080 canvas, scaled to fit the window (so pixel sizes are true). Click a cell to see it
 * full size; click again or press Esc to go back. F3 shows the performance overlay.
 *
 * Views: ocean (every setting in every shot, with the test box).
 */
import { SETTINGS } from '../assets/settings.js';
import { SHOT_KINDS, computeShotPose, pixelsPerMetre, readShot } from './core/shot-pose.js';
import { applySetting, buildSea, createEnvironment, updateEnvironment } from './render/environment.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { applyShotPose } from './render/shots.js';
import { createStage, fixStageSize, renderStage } from './render/stage.js';
import { createFloatingBox, rideWaves } from './render/test-box.js';
import { bindHotkeys } from './ui/hotkeys.js';

const BOARD = { width: 1920, height: 1080 };
const SAILOR_HEIGHT = 1.7;

/**
 * @typedef {object} Cell
 * @property {string} setting
 * @property {string} shot
 * @property {number} x left, board pixels
 * @property {number} y top, board pixels
 * @property {number} w
 * @property {number} h
 */

/**
 * Finds an element by id, with its expected type.
 * @template {HTMLElement} T
 * @param {string} id
 * @param {new () => T} type
 * @returns {T}
 */
function findElement(id, type) {
  const el = document.getElementById(id);
  if (!(el instanceof type)) throw new Error(`sheet.html needs #${id}`);
  return el;
}

/**
 * Scales the board to fit the window and centres it.
 * @param {HTMLElement} board
 * @returns {{ scale: number, left: number, top: number }}
 */
function fitBoard(board) {
  const scale = Math.min(innerWidth / BOARD.width, innerHeight / BOARD.height);
  const left = (innerWidth - BOARD.width * scale) / 2;
  const top = (innerHeight - BOARD.height * scale) / 2;
  board.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  return { scale, left, top };
}

/**
 * Every setting (rows) in every shot (columns).
 * @returns {Cell[]}
 */
function layoutGrid() {
  const settings = Object.keys(SETTINGS);
  const shots = Object.keys(SHOT_KINDS);
  const w = BOARD.width / shots.length;
  const h = BOARD.height / settings.length;
  return settings.flatMap((setting, row) => shots.map((shot, col) => ({ setting, shot, x: col * w, y: row * h, w, h })));
}

/**
 * Writes one label per cell: setting, shot, and how tall a sailor is there.
 * @param {HTMLElement} labels
 * @param {Cell[]} cells
 */
function showLabels(labels, cells) {
  labels.replaceChildren(...cells.map((cell) => {
    const div = document.createElement('div');
    div.className = 'label';
    div.style.left = `${cell.x + 8}px`;
    div.style.top = `${cell.y + 8}px`;
    const sailor = SAILOR_HEIGHT * pixelsPerMetre(cell.shot, cell.h);
    div.textContent = `${cell.setting} · ${cell.shot} · sailor ${sailor.toFixed(1)} px`;
    return div;
  }));
}

/**
 * Reads the cells to show from the URL: one focused cell, or the whole grid.
 * @returns {Cell[]}
 */
function readCells() {
  const params = new URLSearchParams(location.search);
  const setting = params.get('setting') ?? '';
  const shot = params.get('shot') ?? '';
  if (Object.hasOwn(SETTINGS, setting) && Object.hasOwn(SHOT_KINDS, shot)) {
    return [{ setting, shot, x: 0, y: 0, w: BOARD.width, h: BOARD.height }];
  }
  return layoutGrid();
}

/**
 * Switches between the grid and one focused cell by rewriting the URL.
 * @param {Cell | null} cell the cell to focus, or null for the grid
 */
function focusCell(cell) {
  const params = new URLSearchParams({ view: 'ocean' });
  if (cell) {
    params.set('setting', cell.setting);
    params.set('shot', cell.shot);
  }
  history.replaceState(null, '', `?${params}`);
}

/**
 * Renders one cell: its setting, its box, its shot, in its part of the canvas.
 * @param {import('./render/stage.js').Stage} stage
 * @param {import('./render/environment.js').Environment} env
 * @param {Record<string, import('./render/test-box.js').FloatingBox>} boxes
 * @param {Cell} cell
 * @param {number} t
 */
function renderCell(stage, env, boxes, cell, t) {
  applySetting(env, SETTINGS[cell.setting]);
  for (const [name, box] of Object.entries(boxes)) box.object.visible = name === cell.setting;
  stage.camera.aspect = cell.w / cell.h;
  stage.camera.updateProjectionMatrix();
  const box = boxes[cell.setting];
  applyShotPose(stage.camera, computeShotPose(readShot([cell.shot, 'test-box', { bearingDeg: 120 }]), { ...box.place, y: 0 }, t));
  updateEnvironment(env, stage.camera, { width: cell.w, height: cell.h }, t);
  const bottom = BOARD.height - cell.y - cell.h;
  stage.renderer.setViewport(cell.x, bottom, cell.w, cell.h);
  stage.renderer.setScissor(cell.x, bottom, cell.w, cell.h);
  renderStage(stage);
}

/**
 * Builds the ocean view: one environment, one floating box per setting.
 * @param {import('./render/stage.js').Stage} stage
 */
function buildOceanView(stage) {
  const env = createEnvironment(stage.scene);
  /** @type {Record<string, import('./render/test-box.js').FloatingBox>} */
  const boxes = {};
  for (const name of Object.keys(SETTINGS)) {
    boxes[name] = createFloatingBox({ x: 0, z: 0, headingDeg: 270 });
    stage.scene.add(boxes[name].object);
  }
  return { env, boxes };
}

/**
 * Finds the cell under a click, in board pixels.
 * @param {Cell[]} cells
 * @param {MouseEvent} event
 * @param {{ scale: number, left: number, top: number }} fit
 * @returns {Cell | undefined}
 */
function findClickedCell(cells, event, fit) {
  const x = (event.clientX - fit.left) / fit.scale;
  const y = (event.clientY - fit.top) / fit.scale;
  return cells.find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
}

/**
 * Shows a message instead of the sheet.
 * @param {string} text
 */
function showMessage(text) {
  const p = document.createElement('p');
  p.id = 'message';
  p.textContent = text;
  document.body.replaceChildren(p);
}

/** Builds the sheet and starts it. */
function startSheet() {
  if (new URLSearchParams(location.search).get('view') !== 'ocean') return showMessage('Unknown view. Try sheet.html?view=ocean');
  const board = findElement('board', HTMLDivElement);
  const labels = findElement('labels', HTMLDivElement);
  const stage = createStage(findElement('stage', HTMLCanvasElement));
  fixStageSize(stage, BOARD.width, BOARD.height);
  stage.renderer.setScissorTest(true);
  let fit = fitBoard(board);
  addEventListener('resize', () => { fit = fitBoard(board); });
  let cells = readCells();
  showLabels(labels, cells);
  /** @param {Cell | null} cell */
  const show = (cell) => { focusCell(cell); cells = readCells(); showLabels(labels, cells); };
  board.addEventListener('click', (e) => show(cells.length > 1 ? findClickedCell(cells, e, fit) ?? null : null));
  const overlay = createPerfOverlay(document.body);
  bindHotkeys(window, { F3: () => togglePerfOverlay(overlay), Escape: () => show(null) });
  const { env, boxes } = buildOceanView(stage);
  startFrameLoop(stage, overlay, (t, dt) => {
    for (const [name, box] of Object.entries(boxes)) rideWaves(box, buildSea(SETTINGS[name].sea).waves, t, dt);
    for (const cell of cells) renderCell(stage, env, boxes, cell, t);
  });
}

startSheet();
