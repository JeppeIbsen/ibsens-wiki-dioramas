// @ts-check
/**
 * The WebGL stage: renderer, scene, camera, resize and the per-frame render.
 */
import * as THREE from 'three';

/**
 * Day sky until M1 draws a real one. ocean-sky.md, Not stated: "Sky colour by day → plain mid blue".
 */
export const SKY_DAY_COLOUR = 0x6f9fd2;

/** Starting vertical field of view in degrees (plan §7; tuned in M1). */
const FIELD_OF_VIEW = 30;

/**
 * @typedef {object} Stage
 * @property {THREE.WebGLRenderer} renderer
 * @property {THREE.Scene} scene
 * @property {THREE.PerspectiveCamera} camera
 */

/**
 * Creates the renderer on a canvas, with an empty scene cleared to the day sky colour.
 * @param {HTMLCanvasElement} canvas
 * @returns {Stage}
 */
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(SKY_DAY_COLOUR);
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 30000);
  return { renderer, scene, camera };
}

/**
 * Matches the drawing buffer and camera aspect to the canvas's displayed size.
 * @param {Stage} stage
 */
export function resizeStage(stage) {
  const canvas = stage.renderer.domElement;
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  stage.renderer.setSize(width, height, false);
  stage.camera.aspect = width / height;
  stage.camera.updateProjectionMatrix();
}

/**
 * Renders one frame. Render counts are reset here, so later passes add to the same frame.
 * @param {Stage} stage
 */
export function renderStage(stage) {
  stage.renderer.info.reset();
  stage.renderer.render(stage.scene, stage.camera);
}

/**
 * Reads the draw calls and triangles of the last frame.
 * @param {Stage} stage
 * @returns {import('../core/frame-stats.js').RenderCounts}
 */
export function readRenderCounts(stage) {
  const { calls, triangles } = stage.renderer.info.render;
  return { calls, triangles };
}
