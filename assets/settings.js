// @ts-check
/**
 * Named settings: a sea state, a light preset and a time of day. Chapters name one per beat;
 * the sheet shows them all. The date and latitude are neutral defaults (late October, 26° N),
 * not sourced facts; a chapter can give its own.
 */
import { CALM, TRADE } from './sea-states.js';
import { DAY, NIGHT } from './skies.js';

const AFTERNOON = { dayOfYear: 293, hour: 15, latitudeDeg: 26 };
const LATE_EVENING = { dayOfYear: 293, hour: 22, latitudeDeg: 26 };

/** @type {Readonly<Record<string, import('../src/render/environment.js').Setting>>} */
export const SETTINGS = {
  'trade-day': { light: DAY, sea: TRADE, time: AFTERNOON },
  'trade-night': { light: NIGHT, sea: TRADE, time: LATE_EVENING },
  'calm-day': { light: DAY, sea: CALM, time: AFTERNOON },
  'calm-night': { light: NIGHT, sea: CALM, time: LATE_EVENING },
};
