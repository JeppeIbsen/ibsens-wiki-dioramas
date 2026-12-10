// @ts-check
/**
 * File access for tests: lists articles, pinned sources and checklists under content/.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const CONTENT_DIR = join(REPO_ROOT, 'content');

/**
 * Reads a file as UTF-8 and throws if it holds invalid UTF-8.
 * @param {string} path
 * @returns {string}
 */
export function readUtf8Strict(path) {
  return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
}

/**
 * Lists article folders under content/.
 * @returns {string[]}
 */
export function listArticles() {
  return readdirSync(CONTENT_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Lists the file stems in an article's source folder that have a given extension.
 * @param {string} article
 * @param {'.txt' | '.json'} extension
 * @returns {string[]}
 */
export function listSourceStems(article, extension) {
  const dir = join(CONTENT_DIR, article, 'source');
  return readdirSync(dir).filter((f) => extname(f) === extension).map((f) => basename(f, extension)).sort();
}

/**
 * @param {string} article
 * @param {string} stem
 * @param {'.txt' | '.json'} extension
 * @returns {string}
 */
export function sourcePath(article, stem, extension) {
  return join(CONTENT_DIR, article, 'source', stem + extension);
}

/**
 * Loads every pinned source text of an article, keyed by stem.
 * @param {string} article
 * @returns {Record<string, string>}
 */
export function loadSources(article) {
  /** @type {Record<string, string>} */
  const sources = {};
  for (const stem of listSourceStems(article, '.txt')) sources[stem] = readUtf8Strict(sourcePath(article, stem, '.txt'));
  return sources;
}

/**
 * Lists checklist files of an article (every .md except README.md).
 * @param {string} article
 * @returns {string[]} absolute paths
 */
export function listChecklists(article) {
  const dir = join(CONTENT_DIR, article, 'checklists');
  return readdirSync(dir)
    .filter((f) => extname(f) === '.md' && f !== 'README.md')
    .sort()
    .map((f) => join(dir, f));
}
