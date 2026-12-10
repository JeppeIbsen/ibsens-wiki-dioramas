// @ts-check
/**
 * Sheet view "ships": each ship of the fleet (rows: Santa María, Pinta, the Niña lateen-rigged
 * and square-rigged after La Gomera) from three angles in the medium and wide shots. Every cell
 * is a true-scale crop of a 1920x1080 frame. ?setting= picks the light and sea (default trade-day).
 */
import { SETTINGS } from '../../assets/settings.js';
import { SHIPS } from '../../content/columbus/cast.js';
import { applySetting, createEnvironment, updateEnvironment } from '../render/environment.js';
import { launchShip, layoutCells, sailStraight, shipPixels, shipShotPose, showOnlyShip } from './common.js';

export const SHIP_ROWS = [
  { id: 'santa-maria', name: 'Santa María' },
  { id: 'pinta', name: 'Pinta' },
  { id: 'nina', name: 'Niña, lateen' },
  { id: 'nina-gomera', name: 'Niña, square' },
];

/** Bearings from the ships' heading: starboard quarter (into the sun), port beam, port bow. */
export const ANGLES = [
  { deg: 135, name: 'stbd qtr' },
  { deg: 260, name: 'port beam' },
  { deg: 320, name: 'port bow' },
];

const KINDS = ['medium', 'wide'];
/** Ships sail far apart, so none shows in another's cell. */
const SPACING = 4000;

/**
 * Reads ?setting= for this view.
 * @returns {string}
 */
export function readSheetSetting() {
  const name = new URLSearchParams(location.search).get('setting') ?? '';
  return Object.hasOwn(SETTINGS, name) ? name : 'trade-day';
}

/**
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildShipsView(stage) {
  const env = createEnvironment(stage.scene);
  const setting = readSheetSetting();
  applySetting(env, SETTINGS[setting]);
  const actors = SHIP_ROWS.map((row, i) => launchShip(stage.scene, row.id, SHIPS[row.id], { x: 0, z: i * SPACING }));
  /** @type {Map<string, { ship: number, kind: string, deg: number }>} */
  const meta = new Map();
  const cells = layoutCells(SHIP_ROWS.length, KINDS.length * ANGLES.length, (row, col) => {
    const kind = KINDS[Math.floor(col / ANGLES.length)];
    const angle = ANGLES[col % ANGLES.length];
    const id = `${SHIP_ROWS[row].id}-${kind}-${angle.deg}`;
    meta.set(id, { ship: row, kind, deg: angle.deg });
    return { id, label: `${SHIP_ROWS[row].name} · ${kind} · ${angle.name} · ${shipPixels(SHIPS[SHIP_ROWS[row].id], kind)} px`, framing: 'crop' };
  });
  return {
    cells,
    update(t, dt) {
      sailStraight(actors, { waves: env.ocean.waves, wind: env.wind, foam: env.foam }, t, dt);
    },
    prepare(cell, t, viewport) {
      const m = meta.get(cell.id) ?? { ship: 0, kind: 'medium', deg: 135 };
      showOnlyShip(actors, actors[m.ship].id);
      shipShotPose(stage.camera, actors[m.ship], m.kind, m.deg, t);
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}
