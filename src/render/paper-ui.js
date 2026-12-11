// @ts-check
/**
 * The paper UI (plan §7): an orthographic overlay pass drawn after the scene. The caption and the
 * prompt plate are 2D-canvas drawings (paper tint, a few soft stains, ink text in a system serif)
 * used as textures on quads, laid out in CSS pixels with y up. A canvas is redrawn only when what
 * it shows changes.
 */
import * as THREE from 'three';
import { createRandom, randomBetween } from '../core/rng.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const INK = '#2b2118';
const PAPER = '#efe4c8';
const STAIN = '150, 110, 60';
/** Canvas pixels per CSS pixel, so the ink stays sharp on dense screens. */
const DENSITY = 2;
/** Caption layout in CSS pixels: width, padding, header height, line height, text size, margin below. */
const CAPTION = { width: 640, pad: 20, header: 24, line: 26, size: 19, margin: 24 };
/** Plate size in CSS pixels, and its gap from the sailor's head. */
const PLATE = { width: 150, height: 50, gap: 16 };
/** Seconds: the ring fills, the plate fades after the press, a wrong key's wobble. */
const TIMING = { fill: 0.2, fade: 0.4, gone: 0.8, wobble: 0.35 };

/**
 * @typedef {object} Sheet a canvas drawn on a quad
 * @property {CanvasRenderingContext2D} ctx
 * @property {THREE.CanvasTexture} texture
 * @property {THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>} mesh
 * @property {number} width CSS pixels
 * @property {number} height CSS pixels
 * @property {string} drawn what the canvas shows now
 */

/**
 * @typedef {object} PaperUi
 * @property {THREE.Scene} scene
 * @property {THREE.OrthographicCamera} camera
 * @property {{ sheet: Sheet, lines: string[], date: string, section: string }} caption
 * @property {{ sheet: Sheet, key: string, verb: string, pressed: boolean, pressAge: number, wobbleAge: number }} plate
 */

/**
 * Builds a canvas of a size in CSS pixels, its texture and its quad.
 * @param {number} width
 * @param {number} height
 * @returns {Sheet}
 */
function createSheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * DENSITY);
  canvas.height = Math.ceil(height * DENSITY);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  ctx.scale(DENSITY, DENSITY);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  return { ctx, texture, mesh: new THREE.Mesh(new THREE.PlaneGeometry(width, height), material), width, height, drawn: '' };
}

/**
 * Draws a sheet of paper: the tint and a few soft stains, inside rounded corners.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 */
function drawPaper(ctx, width, height, seed) {
  const random = createRandom(seed);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(1, 1, width - 2, height - 2, 4);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    const [x, y] = [randomBetween(random, 0, width), randomBetween(random, 0, height)];
    const r = randomBetween(random, 0.3, 0.8) * Math.min(width, height);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${STAIN}, ${randomBetween(random, 0.06, 0.14)})`);
    g.addColorStop(1, `rgba(${STAIN}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/**
 * Splits a text into lines no wider than maxWidth in the context's current font.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 */
function wrapWords(ctx, text, maxWidth) {
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Builds the caption: wraps the story's text once and sizes the paper to hold every line.
 * @param {{ text: string, date: string, section: string }} story
 */
function createCaption(story) {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) throw new Error('No 2D canvas');
  probe.font = `${CAPTION.size}px ${SERIF}`;
  const lines = wrapWords(probe, story.text, CAPTION.width - 2 * CAPTION.pad);
  const height = 2 * CAPTION.pad + CAPTION.header + lines.length * CAPTION.line;
  return { sheet: createSheet(CAPTION.width, height), lines, date: story.date, section: story.section };
}

/**
 * Draws the caption with its first `shown` lines, if that changed.
 * @param {PaperUi['caption']} caption
 * @param {number} shown
 */
function drawCaption(caption, shown) {
  const { sheet, lines } = caption;
  if (sheet.drawn === String(shown)) return;
  sheet.drawn = String(shown);
  const { ctx, width, height } = sheet;
  drawPaper(ctx, width, height, 11);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 15px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(caption.date, CAPTION.pad, CAPTION.pad + 13);
  ctx.font = `italic 14px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.7;
  ctx.fillText(caption.section, width - CAPTION.pad, CAPTION.pad + 13);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.font = `${CAPTION.size}px ${SERIF}`;
  const top = CAPTION.pad + CAPTION.header;
  lines.slice(0, shown).forEach((line, i) => ctx.fillText(line, CAPTION.pad, top + (i + 0.75) * CAPTION.line));
  sheet.texture.needsUpdate = true;
}

/**
 * Draws a ring: a faint full circle, inked over as far as fill (0-1) goes.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} fill
 */
function drawRing(ctx, x, y, fill) {
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (fill <= 0) return;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + fill * 2 * Math.PI);
  ctx.stroke();
}

/**
 * Draws the plate (the key, the verb and the ring) if the ring's fill changed.
 * @param {PaperUi['plate']} plate
 * @param {number} fill 0-1
 */
function drawPlate(plate, fill) {
  const { sheet } = plate;
  const drawn = String(Math.round(fill * 24));
  if (sheet.drawn === drawn) return;
  sheet.drawn = drawn;
  const { ctx, width, height } = sheet;
  drawPaper(ctx, width, height, 5);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(10, 12, 58, 26, 4);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `13px ${SERIF}`;
  ctx.fillText(plate.key, 39, 25);
  ctx.textAlign = 'left';
  ctx.font = `italic 600 18px ${SERIF}`;
  ctx.fillText(plate.verb, 76, 25);
  drawRing(ctx, 130, 25, fill);
  sheet.texture.needsUpdate = true;
}

/**
 * Builds the overlay for a story: the caption and the prompt plate.
 * @param {{ text: string, date: string, section: string, prompt: { key: string, verb: string } | null }} story
 * @returns {PaperUi}
 */
export function createPaperUi(story) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const caption = createCaption(story);
  const plate = { sheet: createSheet(PLATE.width, PLATE.height), key: story.prompt?.key ?? '', verb: story.prompt?.verb ?? '', pressed: false, pressAge: 0, wobbleAge: Infinity };
  plate.sheet.mesh.visible = false;
  scene.add(caption.sheet.mesh, plate.sheet.mesh);
  return { scene, camera, caption, plate };
}

/**
 * The plate takes the key: it presses in and its ring fills.
 * @param {PaperUi} ui
 */
export function pressPlate(ui) {
  ui.plate.pressed = true;
  ui.plate.pressAge = 0;
}

/**
 * A wrong key: the plate gives a short press-in wobble.
 * @param {PaperUi} ui
 */
export function wobblePlate(ui) {
  ui.plate.wobbleAge = 0;
}

/**
 * Puts the plate back as it was before the key, for a replay.
 * @param {PaperUi} ui
 */
export function resetPlate(ui) {
  Object.assign(ui.plate, { pressed: false, pressAge: 0, wobbleAge: Infinity });
}

/**
 * How the plate looks now: ring fill, scale, sideways shake (CSS px) and opacity.
 * @param {PaperUi['plate']} plate
 */
function plateLook(plate) {
  const press = plate.pressed ? Math.min(1, plate.pressAge / TIMING.fill) : 0;
  const wobble = Math.min(1, plate.wobbleAge / TIMING.wobble);
  const shake = wobble < 1 ? 5 * Math.sin(plate.wobbleAge * 45) * (1 - wobble) : 0;
  const scale = 1 - 0.14 * Math.sin(Math.PI * press) - (wobble < 1 ? 0.08 * Math.sin(Math.PI * wobble) : 0);
  const fade = plate.pressed ? (plate.pressAge - TIMING.fade) / (TIMING.gone - TIMING.fade) : 0;
  return { fill: press, scale, shake, opacity: 1 - Math.min(1, Math.max(0, fade)) };
}

/**
 * Ages the plate's press and wobble, then draws and places it beside a screen point.
 * @param {PaperUi['plate']} plate
 * @param {{ x: number, y: number } | null} at CSS px, y up
 * @param {boolean} waiting whether the story waits for the key
 * @param {{ width: number, height: number }} size
 * @param {number} dt
 */
function updatePlate(plate, at, waiting, size, dt) {
  plate.pressAge += dt;
  plate.wobbleAge += dt;
  const { mesh } = plate.sheet;
  mesh.visible = at !== null && (waiting || (plate.pressed && plate.pressAge < TIMING.gone));
  if (!at || !mesh.visible) return;
  const look = plateLook(plate);
  drawPlate(plate, look.fill);
  const x = Math.min(size.width - PLATE.width / 2, at.x + PLATE.gap + PLATE.width / 2);
  const y = Math.min(size.height - PLATE.height / 2, at.y + PLATE.gap);
  mesh.position.set(x + look.shake, y, 0);
  mesh.scale.setScalar(look.scale);
  mesh.material.opacity = look.opacity;
}

/**
 * Lays out and draws the overlay for this frame.
 * @param {PaperUi} ui
 * @param {{ width: number, height: number }} size CSS pixels
 * @param {number} shown caption lines to show
 * @param {{ x: number, y: number } | null} plateAt the prompted sailor's head on screen, or null
 * @param {boolean} waiting whether the story waits for the key
 * @param {number} dt
 */
export function updatePaperUi(ui, size, shown, plateAt, waiting, dt) {
  Object.assign(ui.camera, { right: size.width, top: size.height });
  ui.camera.updateProjectionMatrix();
  const { sheet } = ui.caption;
  drawCaption(ui.caption, shown);
  const fit = Math.min(1, (size.width - 2 * CAPTION.margin) / sheet.width);
  sheet.mesh.scale.setScalar(fit);
  sheet.mesh.position.set(size.width / 2, CAPTION.margin + (sheet.height * fit) / 2, 0);
  updatePlate(ui.plate, plateAt, waiting, size, dt);
}

/**
 * Where a world point shows on screen, in CSS pixels with y up; null if behind the camera.
 * @param {THREE.Camera} camera
 * @param {[number, number, number]} p
 * @param {{ width: number, height: number }} size
 */
export function screenPoint(camera, p, size) {
  camera.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(camera);
  if (v.z > 1) return null;
  return { x: ((v.x + 1) / 2) * size.width, y: ((v.y + 1) / 2) * size.height };
}

/**
 * Renders the overlay over the scene already drawn this frame.
 * @param {THREE.WebGLRenderer} renderer
 * @param {PaperUi} ui
 */
export function renderPaperUi(renderer, ui) {
  const autoClear = renderer.autoClear;
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(ui.scene, ui.camera);
  renderer.autoClear = autoClear;
}
