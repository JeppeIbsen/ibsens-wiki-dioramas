// @ts-check
/**
 * The article excerpt for the article panel (plan §9.1): the section headings above it and whole
 * paragraphs, verbatim. Each block keeps where it starts in the raw text and in the excerpt, which
 * is the map that turns raw highlight ranges into excerpt ranges.
 */
import { parseHeading } from './sections.js';
import { quoteRanges } from './story.js';

/**
 * A block of the excerpt: a heading (level 2-6) or a paragraph (level 0), its verbatim text, where it
 * starts in the raw article (`from`) and in the excerpt's text (`at`).
 * @typedef {{ level: number, text: string, from: number, at: number }} Block
 */

/** @typedef {{ text: string, blocks: Block[] }} Excerpt text: the blocks joined with "\n" */

/** @typedef {{ text: string, from: number }} SourceLine */

/**
 * The article's non-blank lines, each with its offset in the raw text.
 * @param {string} article
 * @returns {SourceLine[]}
 */
export function splitLines(article) {
  return [...article.matchAll(/[^\r\n]+/g)]
    .filter((m) => m[0].trim().length > 0)
    .map((m) => ({ text: m[0].trimEnd(), from: m.index ?? 0 }));
}

/**
 * The index of the line holding a raw offset.
 * @param {SourceLine[]} lines
 * @param {number} offset
 */
function lineAt(lines, offset) {
  let found = -1;
  lines.forEach((line, i) => { if (line.from <= offset) found = i; });
  return found;
}

/**
 * The heading lines a line sits under, outermost first.
 * @param {SourceLine[]} lines
 * @param {number} index
 */
function headingsAbove(lines, index) {
  /** @type {{ level: number, line: SourceLine }[]} */
  const stack = [];
  for (const line of lines.slice(0, index)) {
    const heading = parseHeading(line.text);
    if (!heading) continue;
    while (stack.length > 0 && stack[stack.length - 1].level >= heading.level) stack.pop();
    stack.push({ level: heading.level, line });
  }
  return stack.map((h) => h.line);
}

/**
 * A source line as a block: a heading keeps only its title.
 * @param {SourceLine} line
 * @returns {Omit<Block, 'at'>}
 */
function toBlock(line) {
  const heading = parseHeading(line.text);
  if (!heading) return { level: 0, text: line.text, from: line.from };
  return { level: heading.level, text: heading.title, from: line.from + line.text.indexOf(heading.title) };
}

/**
 * The excerpt from the paragraph holding `first` through the one holding `last` (both verbatim, cut only
 * with "…"), led by the headings it sits under; empty if either is missing.
 * @param {string} article source text, as pinned
 * @param {string} first
 * @param {string} last
 * @returns {Excerpt}
 */
export function excerptArticle(article, first, last) {
  const start = quoteRanges(article, first)[0];
  const end = quoteRanges(article, last).at(-1);
  if (!start || !end) return { text: '', blocks: [] };
  const lines = splitLines(article);
  const [a, b] = [lineAt(lines, start.from), lineAt(lines, end.to - 1)];
  /** @type {Block[]} */
  const blocks = [];
  let at = 0;
  for (const line of [...headingsAbove(lines, a), ...lines.slice(a, b + 1)]) {
    const block = { ...toBlock(line), at };
    blocks.push(block);
    at += block.text.length + 1;
  }
  return { text: blocks.map((block) => block.text).join('\n'), blocks };
}

/**
 * Raw ranges as excerpt ranges: each clipped to the blocks it overlaps.
 * @param {Excerpt} excerpt
 * @param {{ from: number, to: number }[]} ranges raw offsets
 * @returns {{ from: number, to: number }[]}
 */
export function toExcerptRanges(excerpt, ranges) {
  const out = [];
  for (const r of ranges) {
    for (const b of excerpt.blocks) {
      const from = Math.max(r.from, b.from);
      const to = Math.min(r.to, b.from + b.text.length);
      if (to > from) out.push({ from: b.at + from - b.from, to: b.at + to - b.from });
    }
  }
  return out;
}
