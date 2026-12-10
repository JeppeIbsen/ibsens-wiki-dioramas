// @ts-check
/**
 * A ship's crew on deck: deck life (core/deck-life.js) drawn as figures that ride with the ship.
 */
import * as THREE from 'three';
import { HAND_PROPS, POSES } from '../../assets/figures/poses.js';
import { planDeck, standHeight } from '../../assets/ships/deck-plan.js';
import { createDeckLife, musterCrew, stepDeckLife } from '../core/deck-life.js';
import { jointsNow } from '../core/figure-motion.js';
import { solveFigure } from '../core/pose.js';
import { createFigureView, drawFigures } from './figures.js';

/** @typedef {import('../../assets/figures/figure.js').FigureAsset} FigureAsset */

/**
 * @typedef {object} Crew
 * @property {string} ship
 * @property {import('../core/deck-life.js').DeckLife} life
 * @property {import('./figures.js').FigureView} view
 * @property {Readonly<Record<string, FigureAsset>>} figures
 */

/**
 * Puts a crew aboard a ship actor: as many as the ship's crew setting, named figures first.
 * @param {import('./ships.js').ShipActor} ship
 * @param {Readonly<Record<string, FigureAsset>>} figures the cast's figures
 * @param {string} crewFigure id of the figure that draws unnamed sailors
 * @param {number} seed
 * @returns {Crew}
 */
export function boardCrew(ship, figures, crewFigure, seed) {
  const members = musterCrew(ship.id, Number(ship.asset.settings.crew ?? 0), figures, crewFigure, seed);
  const life = createDeckLife(planDeck(ship.asset), members, seed + 1);
  const view = createFigureView(life.sailors.length);
  ship.compiled.object.add(view.group);
  return { ship: ship.id, life, view, figures };
}

/**
 * Advances the crew; returns what happened (footsteps, firing).
 * @param {Crew} crew
 * @param {number} dt
 */
export function stepCrew(crew, dt) {
  return stepDeckLife(crew.life, POSES, dt);
}

/**
 * What a sailor holds in hand now.
 * @param {import('../core/deck-life.js').Sailor} s
 */
function heldBy(s) {
  const held = s.task.kind === 'stand' ? s.task.held : null;
  return held && Object.hasOwn(HAND_PROPS, held) ? HAND_PROPS[/** @type {keyof HAND_PROPS} */ (held)] : null;
}

/**
 * Draws the crew for this frame, turned toward the camera.
 * @param {Crew} crew
 * @param {import('three').Camera} camera
 */
export function drawCrew(crew, camera) {
  const { plan } = crew.life;
  drawFigures(crew.view, crew.life.sailors.map((s) => {
    const fig = crew.figures[s.figure];
    return {
      shape: solveFigure(fig.rig, jointsNow(s.motion, POSES)), at: /** @type {[number, number, number]} */ ([s.x, standHeight(plan, s.level, s.z), s.z]),
      facingDeg: s.facingDeg, paints: { skin: fig.paints.skin, garment: s.garment, hose: fig.paints.hose }, held: heldBy(s),
    };
  }), camera);
}

/**
 * Where a sailor's head is in the world.
 * @param {Crew} crew
 * @param {import('./ships.js').ShipActor} ship the ship the crew is aboard
 * @param {string} id
 * @returns {[number, number, number] | null}
 */
export function headInWorld(crew, ship, id) {
  const s = crew.life.sailors.find((x) => x.id === id);
  if (!s) return null;
  const rig = crew.figures[s.figure].rig;
  const head = rig.sole + rig.shin + rig.thigh + rig.torso + rig.neck + rig.head;
  ship.compiled.object.updateMatrixWorld();
  const p = ship.compiled.object.localToWorld(new THREE.Vector3(s.x, standHeight(crew.life.plan, s.level, s.z) + head, s.z));
  return [p.x, p.y, p.z];
}
