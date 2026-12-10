// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameStats, formatFrameReport, recordFrame, summarizeFrames } from '../src/core/frame-stats.js';

test('frame-stats: keeps only the newest samples', () => {
  let stats = createFrameStats(3);
  for (const ms of [10, 20, 30, 40]) stats = recordFrame(stats, { intervalMs: ms, workMs: 1 });
  assert.deepEqual(stats.samples.map((s) => s.intervalMs), [20, 30, 40]);
});

test('frame-stats: summarises fps, mean and worst frame, and cpu work', () => {
  let stats = createFrameStats();
  for (const ms of [10, 20, 30]) stats = recordFrame(stats, { intervalMs: ms, workMs: ms / 10, gpuMs: ms === 20 ? NaN : ms / 5 });
  assert.deepEqual(summarizeFrames(stats), { fps: 50, frameMs: 20, worstMs: 30, workMs: 2, gpuMs: 4 });
  assert.deepEqual(summarizeFrames(createFrameStats()), { fps: 0, frameMs: 0, worstMs: 0, workMs: 0, gpuMs: NaN });
});

test('frame-stats: report shows fps, frame ms, draw calls and triangles', () => {
  const report = formatFrameReport({ fps: 59.94, frameMs: 16.684, worstMs: 18.2, workMs: 0.31, gpuMs: 2.5 }, { calls: 3, triangles: 12345 });
  assert.match(report, /gpu ms\s+2\.50/);
  assert.match(formatFrameReport({ fps: 0, frameMs: 0, worstMs: 0, workMs: 0, gpuMs: NaN }, { calls: 0, triangles: 0 }), /gpu ms\s+n\/a/);
  assert.match(report, /fps\s+59\.9/);
  assert.match(report, /frame ms\s+16\.68 \(worst 18\.20\)/);
  assert.match(report, /cpu ms\s+0\.31/);
  assert.match(report, /draw calls 3/);
  assert.match(report, /triangles\s+12,345/);
});
