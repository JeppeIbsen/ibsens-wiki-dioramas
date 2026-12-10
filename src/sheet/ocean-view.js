// @ts-check
/**
 * Sheet view "ocean": every setting (rows) in every shot (columns), each whole frame shrunk into
 * its cell, with the Santa María sailing in each setting's own sea for scale.
 */
import { SETTINGS } from '../../assets/settings.js';
import { SHIPS } from '../../content/columbus/cast.js';
import { SHOT_KINDS, pixelsPerMetre } from '../core/shot-pose.js';
import { applySetting, buildSea, createEnvironment, updateEnvironment, windVelocity } from '../render/environment.js';
import { launchShip, layoutCells, sailStraight, shipShotPose, showOnlyShip } from './common.js';

const SAILOR_HEIGHT = 1.7;

/**
 * @param {import('../render/stage.js').Stage} stage
 * @returns {import('./common.js').SheetView}
 */
export function buildOceanView(stage) {
  const settings = Object.keys(SETTINGS);
  const shots = Object.keys(SHOT_KINDS);
  const env = createEnvironment(stage.scene);
  const actors = settings.map((name) => launchShip(stage.scene, name, SHIPS['santa-maria'], { x: 0, z: 0 }));
  const h = 1080 / settings.length;
  /** @type {Map<string, { setting: string, shot: string }>} */
  const meta = new Map();
  const cells = layoutCells(settings.length, shots.length, (row, col) => {
    const [setting, shot] = [settings[row], shots[col]];
    meta.set(`${setting}-${shot}`, { setting, shot });
    const sailor = (SAILOR_HEIGHT * pixelsPerMetre(shot, h)).toFixed(1);
    return { id: `${setting}-${shot}`, label: `${setting} · ${shot} · sailor ${sailor} px`, framing: 'fit' };
  });
  return {
    cells,
    update(t, dt) {
      actors.forEach((actor, i) => {
        const setting = SETTINGS[settings[i]];
        sailStraight([actor], { waves: buildSea(setting.sea).waves, wind: windVelocity(setting.sea), foam: setting.light.sea.foam }, t, dt);
      });
    },
    prepare(cell, t, viewport) {
      const { setting, shot } = meta.get(cell.id) ?? { setting: settings[0], shot: shots[0] };
      applySetting(env, SETTINGS[setting]);
      showOnlyShip(actors, setting);
      shipShotPose(stage.camera, actors[settings.indexOf(setting)], shot, 120, t);
      updateEnvironment(env, stage.camera, viewport, t);
    },
  };
}
