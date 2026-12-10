// @ts-check
/**
 * Applies a shot pose (core/shot-pose.js) to the camera.
 */

/**
 * @param {import('three').PerspectiveCamera} camera
 * @param {import('../core/shot-pose.js').ShotPose} pose
 */
export function applyShotPose(camera, pose) {
  camera.position.set(pose.position.x, pose.position.y, pose.position.z);
  camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
  if (camera.fov !== pose.fovDeg) {
    camera.fov = pose.fovDeg;
    camera.updateProjectionMatrix();
  }
}
