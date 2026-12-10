// @ts-check
/**
 * Splits a pinned article (.txt with "== Heading ==" lines) into sections, and finds the
 * sections a quote sits in.
 */
import { containsQuote } from './quotes.js';

/**
 * @typedef {object} Section
 * @property {string} title heading text; "" for the lead
 * @property {number} level 1 for the lead, 2 for "== H ==", 3 for "=== H ===", and so on
 * @property {string[]} path headings from the top level down to this one; [] for the lead
 * @property {string} body text between this heading and the next heading of any level
 */

const HEADING_PATTERN = /^(={2,6})(?!=)\s*(.+?)\s*(?<!=)\1\s*$/;

/**
 * Parses a heading line.
 * @param {string} line
 * @returns {{ level: number, title: string } | null}
 */
export function parseHeading(line) {
  const match = HEADING_PATTERN.exec(line);
  return match ? { level: match[1].length, title: match[2] } : null;
}

/**
 * Builds the heading path for a new heading, given the path stack of the previous one.
 * @param {{ level: number, title: string }[]} stack open headings, outermost first (mutated)
 * @param {{ level: number, title: string }} heading
 * @returns {string[]}
 */
function pushHeadingPath(stack, heading) {
  while (stack.length > 0 && stack[stack.length - 1].level >= heading.level) stack.pop();
  stack.push(heading);
  return stack.map((h) => h.title);
}

/**
 * Splits article text into the lead and one section per heading.
 * @param {string} text
 * @returns {Section[]}
 */
export function splitSections(text) {
  /** @type {{ level: number, title: string }[]} */
  const stack = [];
  const sections = [{ title: '', level: 1, path: /** @type {string[]} */ ([]), lines: /** @type {string[]} */ ([]) }];
  for (const line of text.split(/\r?\n/)) {
    const heading = parseHeading(line);
    if (heading) sections.push({ ...heading, path: pushHeadingPath(stack, heading), lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  return sections.map(({ lines, ...rest }) => ({ ...rest, body: lines.join('\n').trim() }));
}

/**
 * Finds every section whose own body holds the whole quote. A quote whose parts span two
 * sections is found in none.
 * @param {Section[]} sections
 * @param {string} quote
 * @returns {Section[]}
 */
export function findQuoteSections(sections, quote) {
  return sections.filter((section) => containsQuote(section.body, quote));
}

/**
 * Finds a section by its heading text.
 * @param {Section[]} sections
 * @param {string} title
 * @returns {Section | undefined}
 */
export function findSection(sections, title) {
  return sections.find((section) => section.title === title);
}
