// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excerptArticle, toExcerptRanges } from '../src/core/excerpt.js';
import { quoteRanges } from '../src/core/story.js';
import { easeScroll, highlightSegments, layoutBlocks, scrollTarget, wrapText } from '../src/core/text-layout.js';
import { STORY } from '../content/columbus/stories/signs-of-land.js';
import { loadSources } from './helpers/repo.js';

const article = loadSources('columbus').main;
const parts = STORY.parts.filter((p) => p.text.length > 0);
const excerpt = excerptArticle(article, STORY.intro.text, parts[parts.length - 1].text);
/** @type {import('../src/core/text-layout.js').Measure} */
const byLength = (text) => text.length;
const styleOf = () => ({ line: 10, above: 0, below: 0 });

/**
 * The words a list of highlighted segments covers, in order.
 * @param {{ text: string }[]} segments
 */
function wordsOf(segments) {
  return segments.flatMap((s) => s.text.split(/\s+/)).filter((w) => /[\p{L}\p{N}]/u.test(w));
}

test('the excerpt: its headings, then the departure paragraph through the artefacts paragraph', () => {
  const { blocks } = excerpt;
  assert.deepEqual(blocks.slice(0, 2).map((b) => [b.level, b.text]), [[2, 'History'], [3, 'First voyage (1492–1493)']]);
  assert.ok(blocks[2].text.startsWith('Three days into the journey'));
  assert.ok(blocks.some((b) => b.level === 4 && b.text === 'First landing in the Americas'));
  assert.ok(blocks[blocks.length - 1].text.startsWith('On 10 October, Columbus quelled a mutiny'));
});

test('every excerpt block is verbatim and maps back to its raw offset', () => {
  for (const b of excerpt.blocks) {
    assert.equal(article.slice(b.from, b.from + b.text.length), b.text);
    assert.equal(excerpt.text.slice(b.at, b.at + b.text.length), b.text);
  }
});

test('raw highlight ranges translate to the same text in the excerpt', () => {
  const raw = quoteRanges(article, STORY.intro.text);
  const ranges = toExcerptRanges(excerpt, raw);
  assert.deepEqual(ranges.map((r) => excerpt.text.slice(r.from, r.to)), raw.map((r) => article.slice(r.from, r.to)));
  assert.ok(excerpt.text.slice(ranges[0].from, ranges[0].to).includes('departed San Sebastián de La Gomera'));
});

test('the highlighted words equal the caption\'s shown words, word by word', () => {
  const { lines } = layoutBlocks(excerpt.blocks, 60, byLength, styleOf);
  for (const part of parts) {
    const words = part.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
    for (let n = 1; n <= words.length; n++) {
      const segments = highlightSegments(lines, toExcerptRanges(excerpt, quoteRanges(article, part.text, n)), byLength);
      assert.deepEqual(wordsOf(segments), words.slice(0, n), `${part.id}, ${n} words`);
    }
  }
});

test('words cut with "…" are not highlighted', () => {
  const { lines } = layoutBlocks(excerpt.blocks, 60, byLength, styleOf);
  const ranges = toExcerptRanges(excerpt, quoteRanges(article, 'After 29 days … the crew spotted'));
  assert.equal(ranges.length, 2);
  const text = highlightSegments(lines, ranges, byLength).map((s) => s.text).join(' ');
  assert.equal(text.includes('out of sight'), false);
  assert.deepEqual(wordsOf(highlightSegments(lines, ranges, byLength)), ['After', '29', 'days', 'the', 'crew', 'spotted']);
});

test('wrapText keeps lines within the width, and a long word on a line of its own', () => {
  const text = 'aa bb cc dd verylongword ee';
  const lines = wrapText(text, 5, byLength).map((s) => text.slice(s.from, s.to));
  assert.deepEqual(lines, ['aa bb', 'cc dd', 'verylongword', 'ee']);
});

test('layoutBlocks stacks lines with each level\'s spacing', () => {
  const style = (/** @type {number} */ level) => (level ? { line: 20, above: 5, below: 3 } : { line: 10, above: 0, below: 2 });
  const blocks = [{ level: 2, text: 'Head', at: 0 }, { level: 0, text: 'aa bb cc', at: 5 }];
  const { lines, height } = layoutBlocks(blocks, 5, byLength, style);
  assert.deepEqual(lines.map((l) => [l.text, l.at, l.top]), [['Head', 0, 5], ['aa bb', 5, 28], ['cc', 11, 38]]);
  assert.equal(height, 50);
});

test('highlightSegments measures each covered part of a line', () => {
  const lines = [{ level: 0, text: 'aa bb', at: 0, top: 0, height: 10 }, { level: 0, text: 'cc', at: 6, top: 10, height: 10 }];
  assert.deepEqual(highlightSegments(lines, [{ from: 3, to: 8 }], byLength), [
    { line: 0, x0: 3, x1: 5, text: 'bb' },
    { line: 1, x0: 0, x1: 2, text: 'cc' },
  ]);
});

test('scrollTarget moves only as far as it must, and follows the end of a tall highlight', () => {
  const lines = Array.from({ length: 100 }, (_, i) => ({ level: 0, text: 'x', at: i, top: i * 10, height: 10 }));
  const on = (/** @type {number[]} */ ...ids) => ids.map((line) => ({ line, x0: 0, x1: 1, text: 'x' }));
  const box = { view: 200, total: 1000, margin: 20 };
  assert.equal(scrollTarget(lines, [], box, 123), 123);
  assert.equal(scrollTarget(lines, on(10), box, 0), 0);
  assert.equal(scrollTarget(lines, on(50), box, 0), 330);
  assert.equal(scrollTarget(lines, on(5), box, 300), 30);
  assert.equal(scrollTarget(lines, on(10, 60), box, 0), 430);
  assert.equal(scrollTarget(lines, on(99), box, 0), 800);
});

test('easeScroll eases toward the target and snaps when close', () => {
  const step = easeScroll(0, 100, 0.1);
  assert.ok(step > 0 && step < 100);
  let s = 0;
  for (let i = 0; i < 200; i++) s = easeScroll(s, 100, 1 / 60);
  assert.equal(s, 100);
});
