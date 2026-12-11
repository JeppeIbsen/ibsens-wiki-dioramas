// @ts-check
/**
 * The paper UI (plan §7): an orthographic overlay pass drawn after the scene. The caption cards
 * (the intro card and one per part) and the prompt plate are 2D-canvas drawings (paper tint, a few
 * soft stains, ink text in a system serif) used as textures on quads, laid out in CSS pixels with
 * y up. A card reveals its words one by one; a canvas is redrawn only when what it shows changes.
 */
import * as THREE from 'three';
import { createRandom, randomBetween } from '../core/rng.js';

/** The paper's typeface: a system serif. */
export const SERIF = 'Georgia, "Times New Roman", serif';
/** Ink colour. */
export const INK = '#2b2118';
const PAPER = '#efe4c8';
const STAIN = '150, 110, 60';
const KEY_FONT = `13px ${SERIF}`;
const VERB_FONT = `italic 600 18px ${SERIF}`;
/** Canvas pixels per CSS pixel, so the ink stays sharp on dense screens. */
const DENSITY = 2;
/** Card layout in CSS pixels: width, padding, header height, line height, text size, tag row, margin below. */
const CAPTION = { width: 640, pad: 20, header: 24, line: 26, size: 19, tag: 36, margin: 24 };
/** Plate height in CSS pixels, its padding, and its gap from the sailor's head. */
const PLATE = { height: 50, pad: 10, ring: 10, gap: 16 };
/** Seconds: the plate fades once the hold is done, and a wrong key's wobble. */
const TIMING = { fade: 0.4, gone: 0.8, wobble: 0.35 };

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
 * A caption card: header, verbatim text, and an optional key tag (e.g. Space – Begin).
 * @typedef {{ id: string, date: string, section: string, text: string, tag: { key: string, verb: string } | null }} Card
 */

/** @typedef {{ card: Card, sheet: Sheet, lines: string[][] }} CardSheet */

/**
 * @typedef {object} PaperUi
 * @property {THREE.Scene} scene
 * @property {THREE.OrthographicCamera} camera
 * @property {Map<string, CardSheet>} cards by card id
 * @property {{ card: string, words: number }} shown the card on screen and how many of its words show
 * @property {{ sheet: Sheet, label: string, verb: string, held: boolean, doneAge: number, wobbleAge: number }} plate
 */

/**
 * What one frame of the overlay shows.
 * @typedef {object} PaperView
 * @property {string} card id of the card on screen
 * @property {number} shown words of it to show
 * @property {{ x: number, y: number } | null} plateAt the prompted sailor's head on screen (CSS px, y up), or null
 * @property {number} progress the hold's progress, 0-1
 * @property {boolean} waiting whether the story waits for the key
 */

/**
 * Builds a canvas of a size in CSS pixels, its texture and its quad.
 * @param {number} width
 * @param {number} height
 * @returns {Sheet}
 */
export function createSheet(width, height) {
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
 * A 2D context for measuring text.
 * @returns {CanvasRenderingContext2D}
 */
function createProbe() {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) throw new Error('No 2D canvas');
  return probe;
}

/**
 * Draws a sheet of paper: the tint and a few soft stains, inside rounded corners.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 */
export function drawPaper(ctx, width, height, seed) {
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
 * Splits a text into lines of words, each line no wider than maxWidth in the context's current font.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 */
function wrapWords(ctx, text, maxWidth) {
  /** @type {string[][]} */
  const lines = [];
  /** @type {string[]} */
  let line = [];
  for (const word of text.split(/\s+/).filter((w) => w.length > 0)) {
    if (line.length > 0 && ctx.measureText([...line, word].join(' ')).width > maxWidth) {
      lines.push(line);
      line = [];
    }
    line.push(word);
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/**
 * The width of a key tag: the key in a box, then the verb.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} label
 * @param {string} verb
 */
function measureKeyTag(ctx, label, verb) {
  ctx.font = KEY_FONT;
  const box = ctx.measureText(label).width + 16;
  ctx.font = VERB_FONT;
  return box + 8 + ctx.measureText(verb).width;
}

/**
 * Draws a key tag from its left edge at a height: the key in a box, then the verb.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} label
 * @param {string} verb
 * @param {number} x
 * @param {number} y middle
 */
function drawKeyTag(ctx, label, verb, x, y) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.font = KEY_FONT;
  const box = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(x, y - 13, box, 26, 4);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + box / 2, y);
  ctx.textAlign = 'left';
  ctx.font = VERB_FONT;
  ctx.fillText(verb, x + box + 8, y);
}

/**
 * Builds a card's sheet: wraps its text once and sizes the paper to hold every line and the tag.
 * @param {CanvasRenderingContext2D} probe
 * @param {Card} card
 * @returns {CardSheet}
 */
function createCard(probe, card) {
  probe.font = `${CAPTION.size}px ${SERIF}`;
  const lines = wrapWords(probe, card.text, CAPTION.width - 2 * CAPTION.pad);
  const height = 2 * CAPTION.pad + CAPTION.header + lines.length * CAPTION.line + (card.tag ? CAPTION.tag : 0);
  const sheet = createSheet(CAPTION.width, height);
  sheet.mesh.visible = false;
  return { card, sheet, lines };
}

/**
 * The lines as they read with the first `shown` words: a mark without letters ("…") shows once a word before it does.
 * @param {string[][]} lines
 * @param {number} shown
 */
function revealLines(lines, shown) {
  let words = 0;
  return lines.map((line) => line.filter((token) => {
    const word = /[\p{L}\p{N}]/u.test(token);
    if (word) words += 1;
    return word ? words <= shown : words > 0 && words <= shown;
  }).join(' '));
}

/**
 * Draws a card's header: the date on the left, the section on the right.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Card} card
 * @param {number} width
 */
function drawHeader(ctx, card, width) {
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 15px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(card.date, CAPTION.pad, CAPTION.pad + 13);
  ctx.font = `italic 14px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.7;
  ctx.fillText(card.section, width - CAPTION.pad, CAPTION.pad + 13);
  ctx.globalAlpha = 1;
}

/**
 * Draws a card with its first `shown` words, if that changed.
 * @param {CardSheet} cs
 * @param {number} shown
 */
function drawCard(cs, shown) {
  const { sheet, card } = cs;
  if (sheet.drawn === String(shown)) return;
  sheet.drawn = String(shown);
  const { ctx, width, height } = sheet;
  drawPaper(ctx, width, height, 11);
  drawHeader(ctx, card, width);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${CAPTION.size}px ${SERIF}`;
  const top = CAPTION.pad + CAPTION.header;
  revealLines(cs.lines, shown).forEach((line, i) => ctx.fillText(line, CAPTION.pad, top + (i + 0.75) * CAPTION.line));
  if (card.tag) {
    const x = width - CAPTION.pad - measureKeyTag(ctx, card.tag.key, card.tag.verb);
    drawKeyTag(ctx, card.tag.key, card.tag.verb, x, height - CAPTION.pad - CAPTION.tag / 2 + 4);
  }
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
  ctx.arc(x, y, PLATE.ring, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (fill <= 0) return;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, PLATE.ring, -Math.PI / 2, -Math.PI / 2 + fill * 2 * Math.PI);
  ctx.stroke();
}

/**
 * Draws the plate (the key, the verb and the ring of progress) if the ring's fill changed.
 * @param {PaperUi['plate']} plate
 * @param {number} fill 0-1
 */
function drawPlate(plate, fill) {
  const { sheet } = plate;
  const drawn = String(Math.round(fill * 48));
  if (sheet.drawn === drawn) return;
  sheet.drawn = drawn;
  const { ctx, width, height } = sheet;
  drawPaper(ctx, width, height, 5);
  drawKeyTag(ctx, plate.label, plate.verb, PLATE.pad, height / 2);
  drawRing(ctx, width - PLATE.pad - PLATE.ring, height / 2, fill);
  sheet.texture.needsUpdate = true;
}

/**
 * Builds the prompt plate, wide enough for its key and verb.
 * @param {CanvasRenderingContext2D} probe
 * @param {{ kind: string, key: string, verb: string } | null} prompt
 */
function createPlate(probe, prompt) {
  const label = prompt ? `${prompt.kind === 'hold' ? 'Hold ' : ''}${prompt.key}` : '';
  const verb = prompt?.verb ?? '';
  const width = Math.ceil(2 * PLATE.pad + measureKeyTag(probe, label, verb) + 12 + 2 * PLATE.ring);
  const sheet = createSheet(width, PLATE.height);
  sheet.mesh.visible = false;
  return { sheet, label, verb, held: false, doneAge: Infinity, wobbleAge: Infinity };
}

/**
 * Builds the overlay for a story: a sheet per caption card, and the prompt plate.
 * @param {{ cards: Card[], prompt: { kind: string, key: string, verb: string } | null }} story
 * @returns {PaperUi}
 */
export function createPaperUi(story) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const probe = createProbe();
  const cards = new Map(story.cards.map((card) => [card.id, createCard(probe, card)]));
  const plate = createPlate(probe, story.prompt);
  for (const cs of cards.values()) scene.add(cs.sheet.mesh);
  scene.add(plate.sheet.mesh);
  return { scene, camera, cards, shown: { card: story.cards[0]?.id ?? '', words: 0 }, plate };
}

/**
 * The key goes down on the plate: it presses in while held.
 * @param {PaperUi} ui
 */
export function pressPlate(ui) {
  ui.plate.held = true;
}

/**
 * The key comes up: the plate springs back.
 * @param {PaperUi} ui
 */
export function releasePlate(ui) {
  ui.plate.held = false;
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
  Object.assign(ui.plate, { held: false, doneAge: Infinity, wobbleAge: Infinity });
}

/**
 * How the plate looks now: scale, sideways shake (CSS px) and opacity.
 * @param {PaperUi['plate']} plate
 * @param {boolean} waiting
 */
function plateLook(plate, waiting) {
  const wobble = Math.min(1, plate.wobbleAge / TIMING.wobble);
  const shake = wobble < 1 ? 5 * Math.sin(plate.wobbleAge * 45) * (1 - wobble) : 0;
  const scale = (plate.held && waiting ? 0.92 : 1) - (wobble < 1 ? 0.08 * Math.sin(Math.PI * wobble) : 0);
  const fade = waiting ? 0 : (plate.doneAge - TIMING.fade) / (TIMING.gone - TIMING.fade);
  return { scale, shake, opacity: 1 - Math.min(1, Math.max(0, fade)) };
}

/**
 * Ages the plate, then draws and places it beside a screen point: shown while the story waits, fading once the hold is done.
 * @param {PaperUi['plate']} plate
 * @param {PaperView} view
 * @param {{ width: number, height: number }} size
 * @param {number} dt
 */
function updatePlate(plate, view, size, dt) {
  plate.doneAge = view.waiting ? 0 : plate.doneAge + dt;
  plate.wobbleAge += dt;
  const { mesh } = plate.sheet;
  const at = view.plateAt;
  mesh.visible = at !== null && (view.waiting || (view.progress >= 1 && plate.doneAge < TIMING.gone));
  if (!at || !mesh.visible) return;
  const look = plateLook(plate, view.waiting);
  drawPlate(plate, view.progress);
  const { width, height } = plate.sheet;
  const x = Math.min(size.width - width / 2, at.x + PLATE.gap + width / 2);
  const y = Math.min(size.height - height / 2, at.y + PLATE.gap);
  mesh.position.set(x + look.shake, y, 0);
  mesh.scale.setScalar(look.scale);
  mesh.material.opacity = look.opacity;
}

/**
 * Shows one card at the bottom centre with its revealed words, and hides the others.
 * @param {PaperUi} ui
 * @param {PaperView} view
 * @param {{ width: number, height: number }} size
 */
function updateCards(ui, view, size) {
  ui.shown = { card: view.card, words: view.shown };
  for (const [id, cs] of ui.cards) cs.sheet.mesh.visible = id === view.card;
  const cs = ui.cards.get(view.card);
  if (!cs) return;
  drawCard(cs, view.shown);
  const { sheet } = cs;
  const fit = Math.min(1, (size.width - 2 * CAPTION.margin) / sheet.width);
  sheet.mesh.scale.setScalar(fit);
  sheet.mesh.position.set(size.width / 2, CAPTION.margin + (sheet.height * fit) / 2, 0);
}

/**
 * Lays out and draws the overlay for this frame.
 * @param {PaperUi} ui
 * @param {{ width: number, height: number }} size CSS pixels
 * @param {PaperView} view
 * @param {number} dt
 */
export function updatePaperUi(ui, size, view, dt) {
  Object.assign(ui.camera, { right: size.width, top: size.height });
  ui.camera.updateProjectionMatrix();
  updateCards(ui, view, size);
  updatePlate(ui.plate, view, size, dt);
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
