// @ts-check
/**
 * Pins the current revision of an English Wikipedia article into the repo:
 *   content/<article>/source/<stem>.txt   plain text, headings as "== Heading =="
 *   content/<article>/source/<stem>.json  title, revid, timestamp, url, oldid_url, license
 *
 * Usage: node tools/fetch-wiki.js <article> <stem> "<Wikipedia title>" [--force]
 *   e.g. node tools/fetch-wiki.js columbus lombard "Lombard (gun)"
 *
 * Refuses to overwrite a pinned stem unless --force is given. Afterwards, add the printed row to
 * ATTRIBUTION.md (the sources test fails until you do).
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const API_URL = 'https://en.wikipedia.org/w/api.php';
const USER_AGENT = 'fetch-wiki/1.0 (Node.js script that pins article text)';
const LICENSE = 'CC BY-SA 4.0';
const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const USAGE = 'Usage: node tools/fetch-wiki.js <article> <stem> "<Wikipedia title>" [--force]';

/**
 * @typedef {object} PinMeta
 * @property {string} title
 * @property {number} revid
 * @property {string} timestamp
 * @property {string} url
 * @property {string} oldid_url
 * @property {string} license
 */

/**
 * @typedef {object} PinArgs
 * @property {string} article folder under content/, e.g. "columbus"
 * @property {string} stem file stem, e.g. "santa-maria"
 * @property {string} title Wikipedia article title
 * @property {boolean} force overwrite an existing pin
 */

/**
 * Encodes a title the way the pinned URLs do: spaces to "_", then percent-encoding,
 * including the parentheses that encodeURIComponent leaves alone.
 * @param {string} title
 * @returns {string}
 */
export function encodeTitle(title) {
  const escaped = encodeURIComponent(title.replace(/ /g, '_'));
  return escaped.replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * @param {string} title
 * @returns {string}
 */
export function buildArticleUrl(title) {
  return `https://en.wikipedia.org/wiki/${encodeTitle(title)}`;
}

/**
 * @param {number} revid
 * @returns {string}
 */
export function buildOldidUrl(revid) {
  return `https://en.wikipedia.org/w/index.php?oldid=${revid}`;
}

/**
 * Builds the API query that returns the plain-text extract and the id of the same revision.
 * @param {string} title
 * @returns {string}
 */
export function buildApiUrl(title) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', redirects: '1',
    prop: 'extracts|revisions', explaintext: '1', exsectionformat: 'wiki',
    rvprop: 'ids|timestamp', titles: title,
  });
  return `${API_URL}?${params}`;
}

/**
 * @param {string} title
 * @param {number} revid
 * @param {string} timestamp
 * @returns {PinMeta}
 */
export function buildPinMeta(title, revid, timestamp) {
  return { title, revid, timestamp, url: buildArticleUrl(title), oldid_url: buildOldidUrl(revid), license: LICENSE };
}

/**
 * Reads the page out of an API response.
 * @param {any} response parsed JSON from buildApiUrl
 * @returns {{ meta: PinMeta, text: string }}
 */
export function readApiPage(response) {
  const page = response?.query?.pages?.[0];
  if (!page || page.missing || page.invalid) throw new Error(`No such article: ${page?.title ?? '?'}`);
  const revision = page.revisions?.[0];
  if (!revision || typeof page.extract !== 'string' || page.extract.trim() === '') {
    throw new Error(`No text or revision returned for ${page.title}`);
  }
  return { meta: buildPinMeta(page.title, revision.revid, revision.timestamp), text: page.extract };
}

/**
 * Formats the ATTRIBUTION.md table row for a pinned article.
 * @param {PinMeta} meta
 * @returns {string}
 */
export function formatAttributionRow(meta) {
  return `| [${meta.title}](${meta.url}) | [${meta.revid}](${meta.oldid_url}) | ${meta.timestamp} |`;
}

/**
 * Parses command-line arguments.
 * @param {string[]} argv arguments after the script path
 * @returns {PinArgs}
 */
export function parseArgs(argv) {
  const force = argv.includes('--force');
  const [article, stem, title, ...extra] = argv.filter((a) => a !== '--force');
  if (!article || !stem || !title || extra.length > 0) throw new Error(USAGE);
  for (const name of [article, stem]) {
    if (!NAME_PATTERN.test(name)) throw new Error(`"${name}" must be lower-case words joined by "-"`);
  }
  return { article, stem, title, force };
}

/**
 * Fetches the current revision of an article.
 * @param {string} title
 * @returns {Promise<{ meta: PinMeta, text: string }>}
 */
async function fetchArticle(title) {
  const res = await fetch(buildApiUrl(title), { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Wikipedia API answered ${res.status} ${res.statusText}`);
  return readApiPage(await res.json());
}

/**
 * Fetches an article and writes its .txt and .json, refusing to overwrite without force.
 * @param {PinArgs} args
 */
async function pinArticle(args) {
  const dir = join(REPO_ROOT, 'content', args.article, 'source');
  const txtPath = join(dir, `${args.stem}.txt`);
  const jsonPath = join(dir, `${args.stem}.json`);
  if (!args.force && (existsSync(txtPath) || existsSync(jsonPath))) {
    throw new Error(`"${args.stem}" is already pinned in ${dir}. Use --force to replace it.`);
  }
  const { meta, text } = await fetchArticle(args.title);
  await mkdir(dir, { recursive: true });
  await writeFile(txtPath, text, 'utf8');
  await writeFile(jsonPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Pinned "${meta.title}" revision ${meta.revid} as ${args.stem}.`);
  console.log(`Add this row to ATTRIBUTION.md:\n${formatAttributionRow(meta)}`);
}

if (import.meta.main) {
  try {
    await pinArticle(parseArgs(process.argv.slice(2)));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}
