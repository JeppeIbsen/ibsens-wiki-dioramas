// @ts-check
/**
 * Checklist coverage: every checklist id must name something that is built. An id resolves if
 * - its first segment is an entry of the cast and the rest is one of that entry's settings
 *   (fleet-1492 "pinta.beam"), part names or tags (fleet-1492 "pinta.rudder"); or
 * - it is a tag on a part of an entry in the checklist's scope: entries whose type is the
 *   checklist's stem (carrack.md checks carracks only), or every entry if no type matches.
 * Pure: assets in, messages out.
 */
import { walkParts } from '../kit/part.js';

/** @typedef {import('../kit/part.js').Asset} Asset */

/**
 * Every tag and part name in an asset.
 * @param {Asset} asset
 * @returns {{ tags: Set<string>, names: Set<string> }}
 */
export function collectMarks(asset) {
  const tags = new Set();
  const names = new Set();
  walkParts(asset.root, (part) => {
    names.add(part.name);
    for (const tag of part.tags) tags.add(tag);
  });
  return { tags, names };
}

/**
 * Whether a dot path leads to a defined value in a settings object.
 * @param {Record<string, unknown>} settings
 * @param {string} path
 */
export function hasSetting(settings, path) {
  /** @type {unknown} */
  let here = settings;
  for (const key of path.split('.')) {
    if (here === null || typeof here !== 'object' || !Object.hasOwn(here, key)) return false;
    here = /** @type {Record<string, unknown>} */ (here)[key];
  }
  return here !== undefined;
}

/**
 * Whether "<entry>.<rest>" names a setting, part or tag of that entry.
 * @param {string} id
 * @param {Readonly<Record<string, Asset>>} entries
 */
function resolvesOnEntry(id, entries) {
  const dot = id.indexOf('.');
  if (dot < 0) return false;
  const entry = entries[id.slice(0, dot)];
  if (!entry || !Object.hasOwn(entries, id.slice(0, dot))) return false;
  const rest = id.slice(dot + 1);
  const { tags, names } = collectMarks(entry);
  return hasSetting(entry.settings, rest) || names.has(rest) || tags.has(rest);
}

/**
 * The ids of one checklist that resolve to nothing built.
 * @param {string[]} ids
 * @param {string} stem the checklist's file stem, e.g. 'carrack'
 * @param {Readonly<Record<string, Asset>>} entries the cast and any type samples, by id
 * @returns {string[]}
 */
export function findUncovered(ids, stem, entries) {
  const all = Object.values(entries);
  const typed = all.filter((a) => a.type === stem);
  const scopeTags = new Set((typed.length > 0 ? typed : all).flatMap((a) => [...collectMarks(a).tags]));
  return ids.filter((id) => !scopeTags.has(id) && !resolvesOnEntry(id, entries));
}
