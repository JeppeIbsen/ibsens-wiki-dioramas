// @ts-check
/**
 * Numeric assertions for tests.
 */
import assert from 'node:assert/strict';

/**
 * Asserts that two numbers differ by at most eps.
 * @param {number} actual
 * @param {number} expected
 * @param {number} [eps]
 */
export function near(actual, expected, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} is not within ${eps} of ${expected}`);
}
