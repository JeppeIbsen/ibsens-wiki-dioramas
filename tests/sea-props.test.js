// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEA_PROPS } from '../content/columbus/cast.js';
import { glowAt } from '../src/core/glow.js';

const LIGHT = /** @type {import('../assets/props/glow.js').GlowSettings} */ (SEA_PROPS.light.settings);

test('light: fades in, rises and falls, then vanishes for good', () => {
  assert.equal(glowAt(LIGHT, -1).brightness, 0);
  assert.ok(glowAt(LIGHT, 2).brightness > 0.5);
  const lifts = Array.from({ length: 40 }, (_, i) => glowAt(LIGHT, 1 + i * 0.1).lift);
  assert.ok(Math.max(...lifts) > LIGHT.rise * 0.9 && Math.min(...lifts) < LIGHT.rise * 0.1);
  assert.equal(glowAt(LIGHT, LIGHT.lasts + 0.1).brightness, 0);
});

test('artefacts: plain shapes at least 2 px in the medium shot (0.35 m)', () => {
  const artefacts = Object.values(SEA_PROPS).filter((p) => p.type === 'artefact');
  assert.ok(artefacts.length >= 3 && artefacts.length <= 5);
  for (const a of artefacts) assert.ok(Number(a.settings.length) >= 0.35);
});
