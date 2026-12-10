// @ts-check
/**
 * Signals a crew gives, drawn as effects: a shout (ink marks around a sailor's head, staying with
 * them) and a lombard shot (flash and smoke at the muzzle; birds nearby take fright).
 */
import { burst } from './fx.js';
import { headInWorld } from './crew.js';
import { partInWorld } from './ships.js';

/**
 * Ink marks around a sailor's head, which stay with them as they move.
 * @param {import('./fx.js').FxView} fx
 * @param {import('./crew.js').Crew} crew
 * @param {import('./ships.js').ShipActor} ship the ship the crew is aboard
 * @param {string} id
 */
export function shoutMarks(fx, crew, ship, id) {
  const locate = () => headInWorld(crew, ship, id);
  const head = locate();
  if (head) burst(fx, 'ink', head, [0, 1, 0], { key: `${ship.id}/${id}`, locate });
}

/**
 * Flash and smoke at a ship's lombard muzzle; frightens a flock, if given.
 * @param {import('./fx.js').FxView} fx
 * @param {import('./ships.js').ShipActor} ship
 * @param {import('./flock.js').FlockActor | null} flock
 * @param {number} t
 */
export function lombardShot(fx, ship, flock, t) {
  const muzzle = partInWorld(ship, 'muzzle');
  if (!muzzle) return;
  burst(fx, 'flash', muzzle.at, muzzle.dir);
  burst(fx, 'smoke', muzzle.at, muzzle.dir);
  flock?.scatters.push({ x: muzzle.at[0], y: muzzle.at[1], z: muzzle.at[2], start: t });
}

/**
 * Whether someone's lombard went off this frame.
 * @param {import('../core/deck-life.js').DeckEvent[]} events
 * @param {string} gunner
 */
export function gunFired(events, gunner) {
  return events.some((e) => e.kind === 'fire' && e.sailor === gunner);
}
