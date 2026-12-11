// @ts-check
/**
 * The cast of the Columbus article: each instance is a type builder with a handful of settings,
 * each traceable to a checklist id (comments). Keys are the ids' first segment, so
 * fleet-1492's "pinta.beam" is CAST.pinta's beam setting.
 */
import { bird, flock } from '../../assets/birds/bird.js';
import { figure } from '../../assets/figures/figure.js';
import { artefact } from '../../assets/props/artefact.js';
import { flag } from '../../assets/props/flag.js';
import { glow } from '../../assets/props/glow.js';
import { lombard } from '../../assets/props/lombard.js';
import { caravel } from '../../assets/ships/caravel.js';
import { carrack } from '../../assets/ships/carrack.js';
import { mountOnRail } from '../../assets/ships/ship.js';

/** Niña: fleet-1492 nina.deck, nina.beam (caravel type article), nina.masts, nina.crew. */
const NINA = { deck: 15, beam: 6, masts: /** @type {3} */ (3), crew: 26 };

/**
 * lombard.md gun.ship: on the Pinta, fired by her captain. Not stated: the place; at the
 * starboard rail of her aft deck, where her captain stands, so he can reach it.
 */
const PINTA_LOMBARD = { u: -0.74, side: /** @type {1} */ (1), inset: 0.6, tags: ['gun.ship'] };

/** @type {Readonly<Record<string, import('../../assets/ships/ship.js').ShipAsset>>} */
export const SHIPS = {
  // fleet-1492: santa-maria.type, .deck, .masts, .crew; beam under Not stated; rig from carrack.md
  'santa-maria': carrack({ deck: 18.9, beam: 6, masts: 3, crew: 40 }),
  // fleet-1492: pinta.type, .deck, .beam, .masts, .rig, .crew; lombard.md gun.tube, gun.ship
  'pinta': mountOnRail(caravel({ deck: 17, beam: 5.36, masts: 3, rig: 'square', crew: 26 }), lombard(), PINTA_LOMBARD),
  // fleet-1492: nina.type, nina.rig (lateen until La Gomera)
  'nina': caravel({ ...NINA, rig: 'latina' }),
  // fleet-1492: nina-gomera.rig (main: "re-rigged to standard square sails"; plan §14)
  'nina-gomera': caravel({ ...NINA, rig: 'square' }),
};

/** Flags carried ashore (fleet-1492 flags.royal, flags.captains); sizes are Not stated. */
export const PROPS = {
  'royal-flag': flag({ design: 'royal', tags: ['flags.royal'] }),
  'captains-flag': flag({ design: 'green-cross', tags: ['flags.captains'] }),
};

/**
 * How many sail on some ships, from their crew settings.
 * @param {string[]} ids
 */
function crewOf(ids) {
  return ids.reduce((sum, id) => sum + Number(SHIPS[id].settings.crew), 0);
}

/**
 * People (crew-1492). The unnamed crew is one figure standing for every sailor; deck life fills
 * each ship up to its crew size. The named three are aboard the ships main puts them on. Where
 * they like to stand (post) is Not stated; crew-1492 records the choices.
 * @type {Readonly<Record<string, import('../../assets/figures/figure.js').FigureAsset>>}
 */
export const FIGURES = {
  // crew-1492: crew.count (the fleet-1492 crew sizes, 40 + 26 + 26); pose.trap, pose.gather
  'crew': figure({ count: crewOf(['santa-maria', 'pinta', 'nina']), poses: { 'pose.trap': 'reach', 'pose.gather': 'gather' } }),
  // crew-1492: columbus.ship
  'columbus': figure({ ship: 'santa-maria', post: 'stern' }),
  // crew-1492: triana.ship; Not stated: at the bow, facing ahead
  'triana': figure({ ship: 'pinta', post: 'bow' }),
  // crew-1492: pinzon.role (the Pinta's captain, fires the lombard)
  'pinzon': figure({ ship: 'pinta', role: 'captain', post: 'stern' }),
};

/**
 * Birds (birds.md). Main hedges the species ("probably"), so the flock mixes the two candidates
 * and no species is labelled. Cluster size, heights, spread, speed and wingbeat are Not stated.
 */
export const BIRDS = {
  // birds.md: curlew.size, curlew.span, curlew.shape, curlew.colour
  'curlew': bird({ size: 0.3, span: 0.7, shape: 'small curlew', colour: { back: 'curlew-back', belly: 'curlew-belly' } }),
  // birds.md: plover.size, plover.span, plover.shape, plover.colour (winter plumage)
  'plover': bird({ size: 0.26, span: 0.66, shape: 'small head and bill', colour: { back: 'plover-back', belly: 'plover-belly' } }),
  // birds.md: flock.size ("immense flocks"), flock.kind (field birds), flock.hedge (both candidates)
  'flock': flock({
    size: 360, cluster: 12, kinds: ['curlew', 'plover'], heights: [20, 35], spread: { across: 320, along: 420 }, speed: 15, wingbeat: [4, 5.5],
    notes: { kind: 'field', hedge: ['curlew', 'plover'] },
  }),
};

/**
 * On the sea (ocean-sky): the floating artefacts, plain dark shapes as main names nothing, and the
 * light "like a little wax candle rising and falling". Shapes, sizes, the light's distance, rise
 * and how long it shows are Not stated. The two smallest grew in M4 R4 (lump 0.7 to 1.0 m, short
 * bar 0.9 to 1.2 m) so all four read at 40 px or more in the low side view.
 */
export const SEA_PROPS = {
  'artefact-1': artefact({ shape: 'bar', length: 1.5, tags: ['sea.artefacts'] }),
  'artefact-2': artefact({ shape: 'slab', length: 1.1, tags: ['sea.artefacts'] }),
  'artefact-3': artefact({ shape: 'lump', length: 1.0, tags: ['sea.artefacts'] }),
  'artefact-4': artefact({ shape: 'bar', length: 1.2, tags: ['sea.artefacts'] }),
  'light': glow({ colour: 'candle', pixels: 9, distance: 6000, bearingDeg: 20, height: 3, rise: 10, period: 3.2, lasts: 24, tags: ['light.candle'] }),
};

/** @type {Readonly<Record<string, import('../../src/kit/part.js').Asset>>} */
export const CAST = { ...SHIPS, ...PROPS, ...FIGURES, ...BIRDS, ...SEA_PROPS };

/**
 * Type variants the type checklists describe but no chapter uses (caravel.md: sails.mixed and
 * the caravela redonda). The ships sheet shows them; the coverage test counts them.
 * @type {Readonly<Record<string, import('../../assets/ships/ship.js').ShipAsset>>}
 */
export const SAMPLES = {
  'caravel-mixed': caravel({ deck: 16, beam: 5.5, masts: 3, rig: 'mixed', sails: ['square', 'square', 'lateen'] }),
  'caravel-redonda': caravel({ deck: 18, beam: 6, rig: 'redonda' }),
};
