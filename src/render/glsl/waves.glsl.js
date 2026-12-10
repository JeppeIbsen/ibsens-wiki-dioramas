// @ts-check
/**
 * Gerstner waves in GLSL: the same formula as src/core/waves.js, line for line.
 * Waves shorter than a few samples at the current footprint fade out, to avoid shimmer. The
 * footprint is anisotropic: vec4(view direction on the sea x, z; size across; size along). At
 * grazing angles a pixel covers far more sea along the view than across it.
 * Ripples are short waves that only bend the normal; floating things ignore them.
 */

export const MAX_WAVES = 12;
export const MAX_RIPPLES = 6;

export const WAVES_GLSL = /* glsl */ `
#define MAX_WAVES ${MAX_WAVES}
#define MAX_RIPPLES ${MAX_RIPPLES}
const float TAU = 6.283185307179586;

uniform vec4 uWaves[MAX_WAVES];          // dirX, dirZ, wavelength, steepness
uniform float uWavePhases[MAX_WAVES];    // wrapped on the CPU
uniform int uWaveCount;
uniform vec4 uRipples[MAX_RIPPLES];
uniform float uRipplePhases[MAX_RIPPLES];
uniform int uRippleCount;

// 1 for waves at least 12 footprints long, 0 at 4 or less. Reflections alias long before
// geometry does, so the margin is wide.
float waveFade(float wavelength, float footprint) {
  return clamp(wavelength / max(footprint, 1e-4) * 0.125 - 0.5, 0.0, 1.0);
}

// Fade for a wave travelling along dir, given the anisotropic footprint.
float waveFadeAlong(vec4 w, vec4 footprint) {
  float c = dot(w.xy, footprint.xy);
  float size = sqrt(c * c * footprint.w * footprint.w + (1.0 - c * c) * footprint.z * footprint.z);
  return waveFade(w.z, size);
}

vec4 makeFootprint(vec3 toEye, float across) {
  float sinGrazing = max(toEye.y / length(toEye), 0.02);
  vec2 flatView = toEye.xz;
  flatView = dot(flatView, flatView) > 1e-8 ? normalize(flatView) : vec2(1.0, 0.0);
  return vec4(flatView, across, across / sinGrazing);
}

vec3 gerstnerPosition(vec2 rest, vec4 footprint) {
  vec3 p = vec3(rest.x, 0.0, rest.y);
  for (int i = 0; i < MAX_WAVES; i++) {
    if (i >= uWaveCount) break;
    vec4 w = uWaves[i];
    float k = TAU / w.z;
    float a = w.w / k * waveFadeAlong(w, footprint);
    float f = k * dot(w.xy, rest) + uWavePhases[i];
    p.x += w.x * a * cos(f);
    p.y += a * sin(f);
    p.z += w.y * a * cos(f);
  }
  return p;
}

void addNormalTerms(vec4 w, float phase, vec2 rest, vec4 footprint, inout vec3 t, inout vec3 b) {
  float s = w.w * waveFadeAlong(w, footprint);
  float f = TAU / w.z * dot(w.xy, rest) + phase;
  float sn = s * sin(f);
  float cs = s * cos(f);
  t += vec3(-w.x * w.x * sn, w.x * cs, -w.x * w.y * sn);
  b += vec3(-w.x * w.y * sn, w.y * cs, -w.y * w.y * sn);
}

vec3 gerstnerNormal(vec2 rest, vec4 footprint) {
  vec3 t = vec3(1.0, 0.0, 0.0);
  vec3 b = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < MAX_WAVES; i++) {
    if (i >= uWaveCount) break;
    addNormalTerms(uWaves[i], uWavePhases[i], rest, footprint, t, b);
  }
  for (int i = 0; i < MAX_RIPPLES; i++) {
    if (i >= uRippleCount) break;
    addNormalTerms(uRipples[i], uRipplePhases[i], rest, footprint, t, b);
  }
  return normalize(cross(b, t));
}
`;
