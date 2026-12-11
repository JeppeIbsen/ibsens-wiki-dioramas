// @ts-check
/**
 * The article panel (plan §9.1): the excerpt of the article as a tall paper sheet on the left of the
 * paper overlay, set like Wikipedia (serif text, headings set apart). A soft marker sits behind the
 * words the caption has revealed, and the sheet scrolls to keep them in view. The canvas is redrawn
 * only when the highlight or the whole-pixel scroll changes.
 */
import * as THREE from 'three';
import { excerptArticle, toExcerptRanges } from '../core/excerpt.js';
import { easeScroll, highlightSegments, layoutBlocks, scrollTarget } from '../core/text-layout.js';
import { createSheet, drawPaper, INK, SERIF } from './paper-ui.js';

/** Layout in CSS pixels: share of the width, margin, padding, the caption card's width, and the narrowest panel shown. */
const PANEL = { share: 0.3, margin: 24, pad: 22, caption: 640, minWidth: 220 };
/** Font, line height and space above and below, per block level (0: paragraph). */
const STYLES = new Map([
  [0, { font: `15px ${SERIF}`, line: 22, above: 0, below: 12 }],
  [2, { font: `25px ${SERIF}`, line: 32, above: 4, below: 12 }],
  [3, { font: `bold 18px ${SERIF}`, line: 26, above: 8, below: 8 }],
  [4, { font: `bold 15px ${SERIF}`, line: 22, above: 8, below: 6 }],
]);
/** The marker's colour. */
const MARKER = 'rgba(238, 196, 64, 0.5)';

/**
 * @typedef {object} ArticlePanel
 * @property {THREE.Group} group add it to the overlay scene
 * @property {string} article the raw text, '' until loaded
 * @property {import('../core/excerpt.js').Excerpt | null} excerpt
 * @property {import('./paper-ui.js').Sheet | null} sheet
 * @property {{ lines: import('../core/text-layout.js').Line[], height: number }} layout
 * @property {{ from: number, to: number }[]} marks excerpt ranges to highlight
 * @property {string} key what the marks were made for
 * @property {import('../core/text-layout.js').Segment[]} segments
 * @property {number} scroll CSS px from the top
 */

/**
 * The style of a block level.
 * @param {number} level
 */
function styleOf(level) {
  return STYLES.get(level) ?? /** @type {{ font: string, line: number, above: number, below: number }} */ (STYLES.get(4));
}

/**
 * Builds the panel, empty until the article loads.
 * @returns {ArticlePanel}
 */
export function createArticlePanel() {
  return { group: new THREE.Group(), article: '', excerpt: null, sheet: null, layout: { lines: [], height: 0 }, marks: [], key: '', segments: [], scroll: 0 };
}

/**
 * Fetches the article (a URL relative to the page) and cuts the excerpt from `first` through `last`.
 * @param {ArticlePanel} panel
 * @param {string} url
 * @param {string} first
 * @param {string} last
 */
export async function loadArticle(panel, url, first, last) {
  const response = await fetch(new URL(url, document.baseURI));
  if (!response.ok) throw new Error(`Article ${url}: HTTP ${response.status}`);
  panel.article = await response.text();
  panel.excerpt = excerptArticle(panel.article, first, last);
  panel.sheet = null;
  panel.key = '';
}

/**
 * A measure that sets text in a block level's font on a context.
 * @param {CanvasRenderingContext2D} ctx
 * @returns {import('../core/text-layout.js').Measure}
 */
function measureOn(ctx) {
  return (text, level) => {
    ctx.font = styleOf(level).font;
    return ctx.measureText(text).width;
  };
}

/**
 * Sets the marks for a reveal key, if it changed: rangesOf gives the raw ranges from the article.
 * @param {ArticlePanel} panel
 * @param {string} key
 * @param {(article: string) => { from: number, to: number }[]} rangesOf
 */
export function markArticle(panel, key, rangesOf) {
  if (!panel.excerpt || key === panel.key) return;
  panel.key = key;
  panel.marks = toExcerptRanges(panel.excerpt, rangesOf(panel.article));
  if (panel.sheet) panel.segments = highlightSegments(panel.layout.lines, panel.marks, measureOn(panel.sheet.ctx));
}

/**
 * The panel's rectangle in CSS px (x, y of its bottom left, y up): left, about 30% wide, clear of the caption card.
 * @param {{ width: number, height: number }} size
 */
export function panelRect(size) {
  const width = Math.floor(Math.min(PANEL.share * size.width, (size.width - PANEL.caption) / 2 - 2 * PANEL.margin));
  return { x: PANEL.margin, y: PANEL.margin, width, height: Math.floor(size.height - 2 * PANEL.margin) };
}

/**
 * Makes the sheet the rectangle's size (laying the text out again) if it is not already.
 * @param {ArticlePanel} panel
 * @param {{ width: number, height: number }} rect
 */
function fitSheet(panel, rect) {
  const old = panel.sheet;
  if (old && old.width === rect.width && old.height === rect.height) return;
  if (old) {
    panel.group.remove(old.mesh);
    old.texture.dispose();
    old.mesh.material.dispose();
    old.mesh.geometry.dispose();
  }
  const sheet = createSheet(rect.width, rect.height);
  panel.group.add(sheet.mesh);
  panel.sheet = sheet;
  const measure = measureOn(sheet.ctx);
  panel.layout = layoutBlocks(panel.excerpt?.blocks ?? [], rect.width - 2 * PANEL.pad, measure, styleOf);
  panel.segments = highlightSegments(panel.layout.lines, panel.marks, measure);
}

/**
 * Draws the marker behind each highlighted segment.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ArticlePanel} panel
 */
function drawMarks(ctx, panel) {
  ctx.fillStyle = MARKER;
  for (const s of panel.segments) {
    const line = panel.layout.lines[s.line];
    ctx.beginPath();
    ctx.roundRect(s.x0 - 2, line.top + 3, s.x1 - s.x0 + 4, line.height - 4, 3);
    ctx.fill();
  }
}

/**
 * Draws the lines between two heights of the column; a top-level heading gets a rule below, as on Wikipedia.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ArticlePanel} panel
 * @param {number} from
 * @param {number} to
 * @param {number} width
 */
function drawLines(ctx, panel, from, to, width) {
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const line of panel.layout.lines) {
    if (line.top + line.height < from || line.top > to) continue;
    ctx.font = styleOf(line.level).font;
    ctx.fillText(line.text, 0, line.top + line.height * 0.74);
    if (line.level !== 2) continue;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, line.top + line.height + 2, width, 1);
    ctx.globalAlpha = 1;
  }
}

/**
 * Draws the paper and the visible text at the current scroll, if the marks or the whole-pixel scroll changed.
 * @param {ArticlePanel} panel
 * @param {import('./paper-ui.js').Sheet} sheet
 */
function drawPanel(panel, sheet) {
  const scroll = Math.round(panel.scroll);
  const drawn = `${panel.key}|${scroll}|${panel.layout.lines.length}`;
  if (sheet.drawn === drawn) return;
  sheet.drawn = drawn;
  const { ctx, width, height } = sheet;
  drawPaper(ctx, width, height, 17);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, PANEL.pad / 2, width, height - PANEL.pad);
  ctx.clip();
  ctx.translate(PANEL.pad, PANEL.pad - scroll);
  drawMarks(ctx, panel);
  drawLines(ctx, panel, scroll - PANEL.pad, scroll + height, width - 2 * PANEL.pad);
  ctx.restore();
  sheet.texture.needsUpdate = true;
}

/**
 * Lays out, scrolls (eased toward the highlight), draws and places the panel for this frame.
 * @param {ArticlePanel} panel
 * @param {{ width: number, height: number }} size CSS pixels
 * @param {number} dt
 */
export function updateArticlePanel(panel, size, dt) {
  const rect = panelRect(size);
  panel.group.visible = panel.excerpt !== null && rect.width >= PANEL.minWidth;
  if (!panel.group.visible) return;
  fitSheet(panel, rect);
  const sheet = /** @type {import('./paper-ui.js').Sheet} */ (panel.sheet);
  const view = rect.height - 2 * PANEL.pad;
  const box = { view, total: panel.layout.height, margin: 0.2 * view };
  panel.scroll = easeScroll(panel.scroll, scrollTarget(panel.layout.lines, panel.segments, box, panel.scroll), dt);
  drawPanel(panel, sheet);
  sheet.mesh.position.set(rect.x + rect.width / 2, rect.y + rect.height / 2, 0);
}
