// @ts-check
/**
 * Verbatim quote matching. Runs of whitespace count as one space, and "…" splits a quote into
 * parts that must each appear verbatim, in order. Nothing else is forgiven: case, punctuation,
 * dashes and quote marks must match the source exactly.
 */

export const ELLIPSIS = '…';

/**
 * Collapses every run of whitespace (including newlines and CRLF) to one space and trims.
 * @param {string} text
 * @returns {string}
 */
export function normalizeWhitespace(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Splits a quote at each "…" into normalised, non-empty parts.
 * @param {string} quote
 * @returns {string[]}
 */
export function splitQuote(quote) {
  return quote.split(ELLIPSIS).map(normalizeWhitespace).filter((part) => part.length > 0);
}

/**
 * Finds a quote in a text.
 * @param {string} text source text
 * @param {string} quote quote, possibly cut with "…"
 * @returns {number} index of the first part in the normalised text, or -1 if any part is missing
 */
export function findQuote(text, quote) {
  const haystack = normalizeWhitespace(text);
  const parts = splitQuote(quote);
  if (parts.length === 0) return -1;
  let from = 0;
  let start = -1;
  for (const part of parts) {
    const at = haystack.indexOf(part, from);
    if (at < 0) return -1;
    if (start < 0) start = at;
    from = at + part.length;
  }
  return start;
}

/**
 * @param {string} text source text
 * @param {string} quote quote, possibly cut with "…"
 * @returns {boolean} true if every part of the quote appears verbatim and in order
 */
export function containsQuote(text, quote) {
  return findQuote(text, quote) >= 0;
}
