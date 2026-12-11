// @ts-check
// Token totals of Claude Code session logs (.jsonl files or directories searched recursively).
// Usage: node tools/token-audit.js <session.jsonl|dir>... [--from ISO] [--to ISO]
// Prints numbers only, never message content.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** @typedef {{ calls: number, input: number, cacheWrite: number, cacheRead: number, output: number, maxContext: number, sumContext: number, images: number }} Totals */

export const WEIGHTS = { input: 1, cacheWrite: 2, cacheRead: 0.1, output: 5 };

/**
 * Splits argv into paths and an optional time window.
 * @param {string[]} argv
 * @returns {{ paths: string[], from: string | null, to: string | null }}
 */
export function parseArgs(argv) {
  /** @type {{ paths: string[], from: string | null, to: string | null }} */
  const out = { paths: [], from: null, to: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--from') out.from = argv[++i];
    else if (argv[i] === '--to') out.to = argv[++i];
    else out.paths.push(argv[i]);
  }
  return out;
}

/**
 * Tells whether a log entry's timestamp lies inside the window.
 * @param {{ timestamp?: string }} entry
 * @param {string | null} from
 * @param {string | null} to
 * @returns {boolean}
 */
export function inWindow(entry, from, to) {
  const t = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
  if (Number.isNaN(t)) return !from && !to;
  return (!from || t >= Date.parse(from)) && (!to || t <= Date.parse(to));
}

/**
 * Counts images inside tool results of one user entry.
 * @param {any} entry
 * @returns {number}
 */
export function countImages(entry) {
  const content = entry?.message?.content;
  if (entry?.type !== 'user' || !Array.isArray(content)) return 0;
  let n = 0;
  for (const item of content) {
    if (item?.type !== 'tool_result' || !Array.isArray(item.content)) continue;
    n += item.content.filter((/** @type {any} */ c) => c?.type === 'image').length;
  }
  return n;
}

/**
 * Sums usage over parsed entries, one call per message id (last usage wins).
 * @param {any[]} entries
 * @returns {Totals}
 */
export function sumUsage(entries) {
  /** @type {Map<string, any>} */
  const usage = new Map();
  let images = 0;
  for (const e of entries) {
    images += countImages(e);
    if (e?.type === 'assistant' && e.message?.id) usage.set(e.message.id, e.message.usage ?? usage.get(e.message.id) ?? {});
  }
  const t = { calls: usage.size, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, maxContext: 0, sumContext: 0, images };
  for (const u of usage.values()) {
    const [i, w, r] = [u.input_tokens || 0, u.cache_creation_input_tokens || 0, u.cache_read_input_tokens || 0];
    t.input += i; t.cacheWrite += w; t.cacheRead += r; t.output += u.output_tokens || 0;
    t.sumContext += i + w + r;
    t.maxContext = Math.max(t.maxContext, i + w + r);
  }
  return t;
}

/**
 * Parses .jsonl text into the entries inside the time window.
 * @param {string} text
 * @param {string | null} from
 * @param {string | null} to
 * @returns {any[]}
 */
export function parseLog(text, from, to) {
  return text.split(/\r?\n/).filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  }).filter((e) => inWindow(e, from, to));
}

/**
 * Weighted total in input-token equivalents.
 * @param {Totals} t
 * @returns {number}
 */
export function weighted(t) {
  return t.input * WEIGHTS.input + t.cacheWrite * WEIGHTS.cacheWrite + t.cacheRead * WEIGHTS.cacheRead + t.output * WEIGHTS.output;
}

/**
 * Adds totals b into a copy of a.
 * @param {Totals} a
 * @param {Totals} b
 * @returns {Totals}
 */
export function addTotals(a, b) {
  return {
    calls: a.calls + b.calls, input: a.input + b.input, cacheWrite: a.cacheWrite + b.cacheWrite,
    cacheRead: a.cacheRead + b.cacheRead, output: a.output + b.output,
    maxContext: Math.max(a.maxContext, b.maxContext), sumContext: a.sumContext + b.sumContext, images: a.images + b.images,
  };
}

/**
 * Formats one line of totals.
 * @param {string} label
 * @param {Totals} t
 * @returns {string}
 */
export function formatTotals(label, t) {
  const mean = t.calls ? Math.round(t.sumContext / t.calls) : 0;
  return `${label}: calls ${t.calls}, in ${t.input}, cache write ${t.cacheWrite}, cache read ${t.cacheRead}, ` +
    `out ${t.output}, context max ${t.maxContext} mean ${mean}, images ${t.images}, ` +
    `weighted ${(weighted(t) / 1e6).toFixed(2)}M`;
}

/**
 * Expands a path to its .jsonl files (directories are searched recursively), sorted.
 * @param {string} path
 * @returns {string[]}
 */
function findJsonl(path) {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true }).flatMap((d) => {
    const p = join(path, d.name);
    if (d.isDirectory()) return findJsonl(p);
    return d.name.endsWith('.jsonl') ? [p] : [];
  }).sort();
}

if (import.meta.main) {
  const { paths, from, to } = parseArgs(process.argv.slice(2));
  const files = [...new Set(paths.flatMap(findJsonl))];
  let total = sumUsage([]);
  for (const f of files) {
    const t = sumUsage(parseLog(readFileSync(f, 'utf8'), from, to));
    console.log(formatTotals(f, t));
    total = addTotals(total, t);
  }
  console.log(formatTotals(`TOTAL (${files.length} files)`, total));
}
