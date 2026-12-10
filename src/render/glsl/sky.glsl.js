// @ts-check
/**
 * The sky's colour in any direction. Shared by the sky pass, the ocean's reflection and the haze,
 * so the sea and sky meet without a seam at the horizon.
 */
export const SKY_GLSL = /* glsl */ `
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uHaze;
uniform float uHazeHeight;     // how high the haze band reaches, as a direction's y (0.02-0.2)
uniform vec3 uSunDir;          // unit vector toward the sun
uniform vec3 uSunColour;
uniform float uSunHalo;        // glow around the sun, 0 at night

vec3 skyColour(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 col = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.7, pow(h, 0.6)));
  col = mix(col, uHaze, exp(-h / uHazeHeight));
  float s = max(dot(dir, uSunDir), 0.0);
  col += uSunColour * uSunHalo * (0.12 * pow(s, 6.0) + 0.35 * pow(s, 60.0));
  return col;
}
`;
