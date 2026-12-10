// @ts-check
/**
 * The contact sheet: sheet.html?view=<name> shows assets and settings at fixed seeds on an exact
 * 1920x1080 canvas, scaled to fit the window (so pixel sizes are true). Click a cell to see its
 * whole frame; click again or press Esc to go back. F3 shows the performance overlay.
 *
 * Views: ocean (every setting in every shot), ships (the fleet from three angles, medium and
 * wide), types (caravel samples, close shot, lombard and flags), figures (poses, deck life,
 * birds), fx (artefacts, the light; effects). ships, types and figures take ?setting=.
 */
import { CLOTH_TIME } from './render/compile.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { createStage, fixStageSize, renderStage } from './render/stage.js';
import { BOARD } from './sheet/common.js';
import { buildFiguresView } from './sheet/figures-view.js';
import { buildFxView } from './sheet/fx-view.js';
import { buildOceanView } from './sheet/ocean-view.js';
import { buildShipsView } from './sheet/ships-view.js';
import { buildTypesView } from './sheet/types-view.js';
import { bindHotkeys } from './ui/hotkeys.js';

/** @typedef {import('./sheet/common.js').SheetCell} SheetCell */

/** @type {Readonly<Record<string, (stage: import('./render/stage.js').Stage) => import('./sheet/common.js').SheetView>>} */
const VIEWS = { ocean: buildOceanView, ships: buildShipsView, types: buildTypesView, figures: buildFiguresView, fx: buildFxView };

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
 * Writes one label per shown cell.
 * @param {HTMLElement} labels
 * @param {{ cell: SheetCell, area: SheetCell }[]} shown
 */
function showLabels(labels, shown) {
  labels.replaceChildren(...shown.map(({ cell, area }) => {
    const div = document.createElement('div');
    div.className = 'label';
    div.style.left = `${area.x + 8}px`;
    div.style.top = `${area.y + 8}px`;
    div.textContent = cell.label;
    return div;
  }));
}

/**
 * The cells to draw: the focused one (?cell=) over the whole board, or all of them.
 * @param {SheetCell[]} cells
 * @returns {{ cell: SheetCell, area: SheetCell }[]}
 */
function readShown(cells) {
  const focus = cells.find((c) => c.id === new URLSearchParams(location.search).get('cell'));
  if (focus) return [{ cell: focus, area: { ...focus, x: 0, y: 0, w: BOARD.width, h: BOARD.height } }];
  return cells.map((cell) => ({ cell, area: cell }));
}

/**
 * Focuses a cell (or goes back to all cells) by rewriting the URL.
 * @param {SheetCell | null} cell
 */
function focusCell(cell) {
  const params = new URLSearchParams(location.search);
  if (cell) params.set('cell', cell.id);
  else params.delete('cell');
  history.replaceState(null, '', `?${params}`);
}

/**
 * Sets the camera's projection for an area; returns the frame size the environment should use.
 * A cropped cell is a true-scale piece of the middle of a 1920x1080 frame.
 * @param {import('three').PerspectiveCamera} camera
 * @param {SheetCell} cell
 * @param {SheetCell} area
 */
function frameArea(camera, cell, area) {
  const crop = cell.framing === 'crop' && area === cell;
  if (crop) camera.setViewOffset(BOARD.width, BOARD.height, (BOARD.width - area.w) / 2, (BOARD.height - area.h) / 2, area.w, area.h);
  else camera.clearViewOffset();
  camera.aspect = crop ? BOARD.width / BOARD.height : area.w / area.h;
  camera.updateProjectionMatrix();
  return crop ? { width: BOARD.width, height: BOARD.height } : { width: area.w, height: area.h };
}

/**
 * Renders one cell into its area of the canvas.
 * @param {import('./render/stage.js').Stage} stage
 * @param {import('./sheet/common.js').SheetView} view
 * @param {{ cell: SheetCell, area: SheetCell }} shown
 * @param {number} t
 */
function renderCell(stage, view, { cell, area }, t) {
  const viewport = frameArea(stage.camera, cell, area);
  view.prepare(cell, t, viewport);
  const bottom = BOARD.height - area.y - area.h;
  stage.renderer.setViewport(area.x, bottom, area.w, area.h);
  stage.renderer.setScissor(area.x, bottom, area.w, area.h);
  renderStage(stage);
}

/**
 * Finds the cell under a click, in board pixels.
 * @param {SheetCell[]} cells
 * @param {MouseEvent} event
 * @param {{ scale: number, left: number, top: number }} fit
 * @returns {SheetCell | undefined}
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
  const name = new URLSearchParams(location.search).get('view') ?? '';
  if (!Object.hasOwn(VIEWS, name)) return showMessage(`Unknown view. Try ${Object.keys(VIEWS).map((v) => `?view=${v}`).join(', ')}`);
  const board = findElement('board', HTMLDivElement);
  const labels = findElement('labels', HTMLDivElement);
  const stage = createStage(findElement('stage', HTMLCanvasElement));
  fixStageSize(stage, BOARD.width, BOARD.height);
  stage.renderer.setScissorTest(true);
  let fit = fitBoard(board);
  addEventListener('resize', () => { fit = fitBoard(board); });
  const view = VIEWS[name](stage);
  let shown = readShown(view.cells);
  showLabels(labels, shown);
  /** @param {SheetCell | null} cell */
  const show = (cell) => { focusCell(cell); shown = readShown(view.cells); showLabels(labels, shown); };
  board.addEventListener('click', (e) => show(shown.length > 1 ? findClickedCell(view.cells, e, fit) ?? null : null));
  const overlay = createPerfOverlay(document.body);
  bindHotkeys(window, { F3: () => togglePerfOverlay(overlay), Escape: () => show(null) });
  startFrameLoop(stage, overlay, (t, dt) => {
    CLOTH_TIME.value = t;
    view.update(t, dt);
    for (const s of shown) renderCell(stage, view, s, t);
  });
}

startSheet();
