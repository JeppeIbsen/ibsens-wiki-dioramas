// @ts-check
/**
 * Parses sourced visual checklists and checks their quotes. The format is defined in
 * content/<article>/checklists/README.md. Pure: strings in, data and error messages out.
 */
import { containsQuote } from './quotes.js';

/**
 * @typedef {object} ChecklistItem
 * @property {string} id dot path, e.g. "hull.stern" or "santa-maria.masts"
 * @property {string} item
 * @property {string} draw
 * @property {string} source file stem in ../source/
 * @property {string} quote the quote without its wrapping double quotes
 * @property {number} line 1-based line number in the file
 */

/**
 * @typedef {object} ChecklistConflict
 * @property {string} topic
 * @property {string} main
 * @property {string} other
 * @property {string} resolution
 * @property {number} line
 */

/**
 * @typedef {object} Checklist
 * @property {string} title the thing, e.g. "Caravel" from "# Caravel checklist"
 * @property {string} scale the text after "Scale: "
 * @property {ChecklistItem[]} items
 * @property {string[]} notStated bullet texts without "- "
 * @property {ChecklistConflict[]} conflicts
 * @property {string[]} errors format errors, each starting with "line N:"
 */

/** @typedef {{ text: string, line: number }} Line */
/** @typedef {{ heading: string, line: number, lines: Line[] }} Block */
/** @typedef {{ cells: string[], line: number }} Row */

const SECTION_ORDER = ['Items', 'Not stated', 'Conflicts'];
const ITEM_HEADER = ['id', 'item', 'draw', 'source', 'quote'];
const CONFLICT_HEADER = ['topic', 'main says', 'other source says', 'resolution'];
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const STEM_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TITLE_PATTERN = /^# (.+) checklist$/;
const SEPARATOR_PATTERN = /^:?-{3,}:?$/;

/**
 * Splits markdown into a preamble block (heading "") and one block per "## " heading.
 * @param {string} markdown
 * @returns {Block[]}
 */
export function splitBlocks(markdown) {
  /** @type {Block[]} */
  const blocks = [{ heading: '', line: 1, lines: [] }];
  markdown.split(/\r?\n/).forEach((text, i) => {
    const match = /^## (.+?)\s*$/.exec(text);
    if (match) blocks.push({ heading: match[1], line: i + 1, lines: [] });
    else blocks[blocks.length - 1].lines.push({ text, line: i + 1 });
  });
  return blocks;
}

/**
 * Splits a markdown table row into trimmed cells. Pipes inside cells are not supported.
 * @param {string} text
 * @returns {string[]}
 */
export function splitTableRow(text) {
  const inner = text.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.trim());
}

/**
 * Removes the plain double quotes around a quote cell.
 * @param {string} cell
 * @returns {string | null} the inner text, or null if the cell is not wrapped in plain quotes
 */
export function unwrapQuote(cell) {
  const match = /^"(.+)"$/s.exec(cell);
  return match ? match[1] : null;
}

/**
 * Keeps only non-blank lines.
 * @param {Line[]} lines
 * @returns {Line[]}
 */
function dropBlankLines(lines) {
  return lines.filter((l) => l.text.trim() !== '');
}

/**
 * Reads the title and scale lines before the first "## " heading.
 * @param {Block} preamble
 * @param {string[]} errors
 * @returns {{ title: string, scale: string }}
 */
function readPreamble(preamble, errors) {
  const [titleLine, scaleLine, ...extra] = dropBlankLines(preamble.lines);
  const title = TITLE_PATTERN.exec(titleLine?.text ?? '')?.[1] ?? '';
  if (!title) errors.push(`line ${titleLine?.line ?? 1}: first line must be "# <Thing> checklist"`);
  const scale = /^Scale: (.+)$/.exec(scaleLine?.text ?? '')?.[1] ?? '';
  if (!scale) errors.push(`line ${scaleLine?.line ?? 1}: a "Scale: …" line must follow the title`);
  for (const line of extra) errors.push(`line ${line.line}: unexpected text before "## Items"`);
  return { title, scale };
}

/**
 * Checks that the "## " sections are exactly Items, Not stated, Conflicts, in that order.
 * @param {Block[]} blocks blocks after the preamble
 * @param {string[]} errors
 */
function checkSectionOrder(blocks, errors) {
  const found = blocks.map((b) => b.heading);
  if (found.join('|') !== SECTION_ORDER.join('|')) {
    errors.push(`line 1: sections must be ${SECTION_ORDER.join(', ')} in that order; found ${found.join(', ') || 'none'}`);
  }
}

/**
 * Reads a table's body rows after checking its header and separator.
 * @param {Block | undefined} block
 * @param {string[]} header expected header cells
 * @param {string[]} errors
 * @returns {Row[]}
 */
function readTable(block, header, errors) {
  if (!block) return [];
  const lines = dropBlankLines(block.lines);
  for (const l of lines.filter((l) => !l.text.trim().startsWith('|'))) {
    errors.push(`line ${l.line}: text outside the table in "${block.heading}"`);
  }
  const [head, separator, ...body] = lines.filter((l) => l.text.trim().startsWith('|'));
  if (!head || splitTableRow(head.text).join('|') !== header.join('|')) {
    errors.push(`line ${head?.line ?? block.line}: "${block.heading}" needs the header | ${header.join(' | ')} |`);
    return [];
  }
  if (!separator || !splitTableRow(separator.text).every((c) => SEPARATOR_PATTERN.test(c))) {
    errors.push(`line ${separator?.line ?? head.line}: missing table separator row`);
  }
  return body.map((l) => ({ cells: splitTableRow(l.text), line: l.line }));
}

/**
 * Checks that a row has the expected number of cells.
 * @param {Row} row
 * @param {number} count
 * @param {string[]} errors
 * @returns {boolean}
 */
function hasCellCount(row, count, errors) {
  if (row.cells.length === count) return true;
  errors.push(`line ${row.line}: expected ${count} cells, found ${row.cells.length}`);
  return false;
}

/**
 * Parses one Items row and reports what is wrong with it.
 * @param {Row} row
 * @param {string[]} errors
 * @returns {ChecklistItem}
 */
function parseItemRow({ cells, line }, errors) {
  const [id, item, draw, source, quoteCell] = cells;
  if (!ID_PATTERN.test(id)) errors.push(`line ${line}: id "${id}" is not a lower-case dot path`);
  if (!item || !draw) errors.push(`line ${line}: item and draw must not be empty`);
  if (!STEM_PATTERN.test(source)) errors.push(`line ${line}: source "${source}" is not a file stem`);
  const quote = unwrapQuote(quoteCell);
  if (quote === null) errors.push(`line ${line}: quote must be wrapped in plain double quotes`);
  if (quote?.includes('\\')) errors.push(`line ${line}: quote must not contain backslashes`);
  return { id, item, draw, source, quote: quote ?? '', line };
}

/**
 * Parses the Items table and reports duplicate ids.
 * @param {Block | undefined} block
 * @param {string[]} errors
 * @returns {ChecklistItem[]}
 */
function parseItems(block, errors) {
  const rows = readTable(block, ITEM_HEADER, errors).filter((r) => hasCellCount(r, ITEM_HEADER.length, errors));
  const items = rows.map((row) => parseItemRow(row, errors));
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) errors.push(`line ${item.line}: duplicate id "${item.id}"`);
    seen.add(item.id);
  }
  if (block && items.length === 0) errors.push(`line ${block.line}: Items has no rows`);
  return items;
}

/**
 * Parses the "Not stated" bullet list.
 * @param {Block | undefined} block
 * @param {string[]} errors
 * @returns {string[]}
 */
function parseNotStated(block, errors) {
  const lines = dropBlankLines(block?.lines ?? []);
  for (const l of lines.filter((l) => !l.text.startsWith('- '))) {
    errors.push(`line ${l.line}: "Not stated" holds only "- " bullets`);
  }
  return lines.filter((l) => l.text.startsWith('- ')).map((l) => l.text.slice(2).trim());
}

/**
 * Parses the Conflicts table.
 * @param {Block | undefined} block
 * @param {string[]} errors
 * @returns {ChecklistConflict[]}
 */
function parseConflicts(block, errors) {
  const rows = readTable(block, CONFLICT_HEADER, errors).filter((r) => hasCellCount(r, CONFLICT_HEADER.length, errors));
  return rows.map(({ cells: [topic, main, other, resolution], line }) => ({ topic, main, other, resolution, line }));
}

/**
 * Parses a checklist file. Format problems are returned in `errors`, never thrown.
 * @param {string} markdown
 * @returns {Checklist}
 */
export function parseChecklist(markdown) {
  /** @type {string[]} */
  const errors = [];
  const [preamble, ...blocks] = splitBlocks(markdown);
  const { title, scale } = readPreamble(preamble, errors);
  checkSectionOrder(blocks, errors);
  /** @param {string} name */
  const find = (name) => blocks.find((b) => b.heading === name);
  const items = parseItems(find('Items'), errors);
  const notStated = parseNotStated(find('Not stated'), errors);
  const conflicts = parseConflicts(find('Conflicts'), errors);
  return { title, scale, items, notStated, conflicts, errors };
}

/**
 * Checks every item's quote against its source text.
 * @param {ChecklistItem[]} items
 * @param {Readonly<Record<string, string>>} sources source text by file stem
 * @returns {string[]} one message per unknown source or quote not found verbatim
 */
export function findQuoteErrors(items, sources) {
  /** @type {string[]} */
  const errors = [];
  for (const item of items) {
    const text = Object.hasOwn(sources, item.source) ? sources[item.source] : undefined;
    if (text === undefined) errors.push(`line ${item.line}: ${item.id}: unknown source "${item.source}"`);
    else if (!containsQuote(text, item.quote)) {
      errors.push(`line ${item.line}: ${item.id}: not verbatim in ${item.source}: "${item.quote}"`);
    }
  }
  return errors;
}
