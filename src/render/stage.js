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
/** Metres. The far plane must reach the horizon seen from the highest shot (about 34 km at 90 m). */
const NEAR_PLANE = 1;
const FAR_PLANE = 80000;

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
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAR_PLANE, FAR_PLANE);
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
 * Renders the scene with the stage camera. Render counts add up until the frame loop resets them,
 * so several passes or viewports count as one frame.
 * @param {Stage} stage
 */
export function renderStage(stage) {
  stage.renderer.render(stage.scene, stage.camera);
}

/**
 * Fixes the drawing buffer at an exact size (the sheet uses 1920x1080 so pixel sizes are true).
 * @param {Stage} stage
 * @param {number} width
 * @param {number} height
 */
export function fixStageSize(stage, width, height) {
  stage.renderer.setPixelRatio(1);
  stage.renderer.setSize(width, height, false);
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

/**
 * Size of the drawing buffer in device pixels.
 * @param {Stage} stage
 * @returns {{ width: number, height: number }}
 */
export function readViewport(stage) {
  const size = stage.renderer.getDrawingBufferSize(new THREE.Vector2());
  return { width: size.x, height: size.y };
}
