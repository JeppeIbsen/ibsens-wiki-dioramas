// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatExport, parseExports, renderApi } from '../tools/api-map.js';
import { parseLog, sumUsage, weighted } from '../tools/token-audit.js';

const SAMPLE = [
  '/**',
  ' * Adds two numbers.',
  ' * @param {number} a',
  ' */',
  'export function add(a, b = f(1)) {}',
  '',
  '/** The answer. */',
  'export const ANSWER = 42;',
  'export async function load(',
  '  url,',
  '  opts,',
  ') {}',
  'export class Box {}',
].join('\r\n');

test('api-map parses exports, params and the first JSDoc line', () => {
  const ex = parseExports(SAMPLE);
  assert.deepEqual(ex.map(formatExport), [
    '- `add(a, b = f(1))`: Adds two numbers.',
    '- `ANSWER`: The answer.',
    '- `load(url, opts)`',
    '- `class Box`',
  ]);
  const md = renderApi([{ path: 'b.js', exports: ex }, { path: 'a.js', exports: ex.slice(0, 1) }]);
  assert.ok(md.indexOf('## a.js') < md.indexOf('## b.js'));
});

test('token-audit dedupes calls by message id and counts tool-result images', () => {
  const log = [
    { type: 'assistant', message: { id: 'm1', usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: 'assistant', message: { id: 'm1', usage: { input_tokens: 10, cache_read_input_tokens: 100, output_tokens: 2 } } },
    { type: 'user', message: { content: [{ type: 'tool_result', content: [{ type: 'image' }, { type: 'text' }] }] } },
  ].map((e) => JSON.stringify(e)).join('\n');
  const t = sumUsage(parseLog(log, null, null));
  assert.equal(t.calls, 1);
  assert.equal(t.images, 1);
  assert.equal(t.maxContext, 110);
  assert.equal(weighted(t), 10 + 10 + 10);
});
