// @ts-check
/**
 * Text layout for the article panel (plan §4, §9.1): word wrap with an injected measure, the line
 * segments a highlight covers, and the eased scroll that keeps the highlight in view. Pure: the
 * measure function is the only tie to a font.
 */

/** @typedef {(text: string, level: number) => number} Measure width of a text set in a block level's font */

/** @typedef {{ level: number, text: string, at: number }} LayoutBlock a block: level (0 paragraph), text, offset in the excerpt */

/** @typedef {{ line: number, above: number, below: number }} LevelStyle line height and space above and below, px */

/** @typedef {{ level: number, text: string, at: number, top: number, height: number }} Line a laid-out line; at: its first character in the excerpt */

/** @typedef {{ line: number, x0: number, x1: number, text: string }} Segment the part of a line a highlight covers, px from the line's left */

/**
 * Wraps a text into lines no wider than maxWidth; a word wider than that gets a line of its own.
 * @param {string} text
 * @param {number} maxWidth
 * @param {(text: string) => number} measure
 * @returns {{ from: number, to: number }[]} each line's slice of the text, first word to last
 */
export function wrapText(text, maxWidth, measure) {
  const spans = [];
  /** @type {{ from: number, to: number } | null} */
  let line = null;
  for (const word of text.matchAll(/\S+/g)) {
    const from = word.index ?? 0;
    const to = from + word[0].length;
    if (line && measure(text.slice(line.from, to)) > maxWidth) {
      spans.push(line);
      line = null;
    }
    line = line ? { from: line.from, to } : { from, to };
  }
  if (line) spans.push(line);
  return spans;
}

/**
 * Lays blocks out as lines down a column of a width.
 * @param {LayoutBlock[]} blocks
 * @param {number} width
 * @param {Measure} measure
 * @param {(level: number) => LevelStyle} styleOf
 * @returns {{ lines: Line[], height: number }}
 */
export function layoutBlocks(blocks, width, measure, styleOf) {
  /** @type {Line[]} */
  const lines = [];
  let y = 0;
  for (const b of blocks) {
    const style = styleOf(b.level);
    y += style.above;
    for (const span of wrapText(b.text, width, (t) => measure(t, b.level))) {
      lines.push({ level: b.level, text: b.text.slice(span.from, span.to), at: b.at + span.from, top: y, height: style.line });
      y += style.line;
    }
    y += style.below;
  }
  return { lines, height: y };
}

/**
 * The line segments that excerpt ranges cover, in line order.
 * @param {Line[]} lines
 * @param {{ from: number, to: number }[]} ranges excerpt offsets
 * @param {Measure} measure
 * @returns {Segment[]}
 */
export function highlightSegments(lines, ranges, measure) {
  /** @type {Segment[]} */
  const segments = [];
  lines.forEach((l, i) => {
    for (const r of ranges) {
      const s = Math.max(r.from, l.at) - l.at;
      const e = Math.min(r.to, l.at + l.text.length) - l.at;
      if (e <= s) continue;
      const [x0, x1] = [measure(l.text.slice(0, s), l.level), measure(l.text.slice(0, e), l.level)];
      segments.push({ line: i, x0, x1, text: l.text.slice(s, e) });
    }
  });
  return segments;
}

/**
 * The scroll (px from the top) that keeps the highlight in view with a margin, moving as little as it
 * can; a highlight taller than the view keeps its end in view. Unchanged without a highlight.
 * @param {Line[]} lines
 * @param {Segment[]} segments
 * @param {{ view: number, total: number, margin: number }} box view height, content height, margin, px
 * @param {number} current
 */
export function scrollTarget(lines, segments, box, current) {
  if (segments.length === 0) return current;
  const top = lines[segments[0].line].top - box.margin;
  const last = lines[segments[segments.length - 1].line];
  const bottom = last.top + last.height + box.margin;
  const want = bottom - top > box.view ? bottom - box.view : Math.min(top, Math.max(current, bottom - box.view));
  return Math.min(Math.max(0, box.total - box.view), Math.max(0, want));
}

/**
 * Eases a scroll toward its target over about `seconds`; snaps once within a quarter pixel.
 * @param {number} current
 * @param {number} target
 * @param {number} dt
 * @param {number} [seconds]
 */
export function easeScroll(current, target, dt, seconds = 0.5) {
  const next = target + (current - target) * Math.exp(-dt / seconds);
  return Math.abs(next - target) < 0.25 ? target : next;
}
