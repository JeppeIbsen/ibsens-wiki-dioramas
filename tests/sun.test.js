// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { northStarDirection, solarDeclination, sunDirection, sunPosition } from '../src/core/sun.js';
import { curvatureDrop, horizonDistance } from '../src/core/earth.js';

const EQUINOX = 80;

test('sun: declination swings between the tropics', () => {
  near(solarDeclination(172), 23.44, 0.1);
  near(solarDeclination(355), -23.44, 0.1);
  near(solarDeclination(EQUINOX), 0, 1);
});

test('sun: equinox noon stands overhead at the equator and due south further north', () => {
  near(sunPosition({ dayOfYear: EQUINOX, hour: 12, latitudeDeg: 0 }).elevationDeg, 90, 1);
  const noon = sunPosition({ dayOfYear: EQUINOX, hour: 12, latitudeDeg: 28 });
  near(noon.elevationDeg, 62, 1);
  near(noon.bearingDeg, 180, 1e-6);
});

test('sun: rises in the east, sets in the west, is down at night', () => {
  const morning = sunPosition({ dayOfYear: EQUINOX, hour: 6, latitudeDeg: 28 });
  near(morning.elevationDeg, 0, 1);
  near(morning.bearingDeg, 90, 1.5);
  near(sunPosition({ dayOfYear: EQUINOX, hour: 18, latitudeDeg: 28 }).bearingDeg, 270, 1.5);
  assert.ok(sunPosition({ dayOfYear: 293, hour: 22, latitudeDeg: 25 }).elevationDeg < -30);
  assert.ok(sunDirection({ dayOfYear: 293, hour: 2, latitudeDeg: 25 }).y < 0);
});

test('sun: the North Star stands due north at the latitude', () => {
  const star = northStarDirection(28);
  near(star.x, 0, 1e-12);
  assert.ok(star.z < 0);
  near(Math.asin(star.y) * 180 / Math.PI, 28, 1e-9);
});

test('earth: horizon distance and drop', () => {
  near(horizonDistance(24), 17487, 5);
  near(horizonDistance(0), horizonDistance(0.5), 0);
  near(curvatureDrop(10000), 7.85, 0.01);
});
