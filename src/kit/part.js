// @ts-check
/**
 * Structure of the shape kit: a part groups shapes around a pivot, and repeat makes copies.
 * A part with a joint moves on its own (a yard swings, a rudder turns), so render/compile.js
 * gives it its own mesh; everything else merges into the nearest moving part above it.
 */

/** @typedef {[number, number, number]} Vec3 */

/**
 * @typedef {object} PartOptions
 * @property {Vec3} [turnDeg] rotation in degrees about x, then y, then z (three.js 'XYZ' order)
 * @property {string | null} [joint] what moves this part, e.g. 'yard', 'rudder', 'vane'
 * @property {string[]} [tags] checklist ids this part draws, e.g. 'hull.stern'
 */

/**
 * @typedef {object} Part
 * @property {'part'} kind
 * @property {string} name lower-case, digits and hyphens
 * @property {Vec3} at pivot in the parent's frame
 * @property {Vec3} turnDeg
 * @property {string | null} joint
 * @property {string[]} tags
 * @property {Shape[]} children
 */

/** @typedef {Part | import('./solids.js').Solid | import('./solids.js').Strands} Shape */

/**
 * @typedef {object} Asset what a type builder returns (ships add their hull and form)
 * @property {string} type e.g. 'carrack', 'flag'
 * @property {Record<string, unknown>} settings as given, with defaults filled in
 * @property {Part} root
 */

const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Groups shapes around a pivot. Children are placed in the part's own frame.
 * @param {string} name
 * @param {Vec3} at
 * @param {Shape[]} children
 * @param {PartOptions} [options]
 * @returns {Part}
 */
export function part(name, at, children, options = {}) {
  if (!NAME_PATTERN.test(name)) throw new Error(`part name "${name}" must be lower-case words joined by hyphens`);
  return {
    kind: 'part',
    name,
    at: [at[0], at[1], at[2]],
    turnDeg: options.turnDeg ? [options.turnDeg[0], options.turnDeg[1], options.turnDeg[2]] : [0, 0, 0],
    joint: options.joint ?? null,
    tags: [...(options.tags ?? [])],
    children: [...children],
  };
}

/**
 * Calls fn n times and flattens one level, so fn may return one shape or a list.
 * @template T
 * @param {number} n
 * @param {(i: number, n: number) => T | T[]} fn
 * @returns {T[]}
 */
export function repeat(n, fn) {
  /** @type {T[]} */
  const out = [];
  for (let i = 0; i < n; i++) {
    const made = fn(i, n);
    if (Array.isArray(made)) out.push(...made);
    else out.push(made);
  }
  return out;
}

/**
 * Visits a part and every part below it, depth first, with its name path from the root.
 * @param {Part} root
 * @param {(part: Part, path: string[]) => void} visit
 * @param {string[]} [path]
 */
export function walkParts(root, visit, path = []) {
  const here = [...path, root.name];
  visit(root, here);
  for (const child of root.children) {
    if (child.kind === 'part') walkParts(child, visit, here);
  }
}
