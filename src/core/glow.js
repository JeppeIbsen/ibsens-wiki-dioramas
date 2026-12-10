// @ts-check
/**
 * How a distant light behaves over time: it fades in, rises and falls slowly, flickers like a
 * small flame, and fades out for good when its time is up. Pure.
 */

/** Seconds to fade in, and to fade out at the end. */
const FADE_IN = 0.8;
const FADE_OUT = 1.6;

/**
 * The light at t seconds after it first appears.
 * @param {import('../../assets/props/glow.js').GlowSettings} settings
 * @param {number} t
 * @returns {{ lift: number, brightness: number }} metres above its lowest; 0-1
 */
export function glowAt(settings, t) {
  if (t < 0 || t > settings.lasts) return { lift: 0, brightness: 0 };
  const fade = Math.min(1, t / FADE_IN, (settings.lasts - t) / FADE_OUT);
  const swing = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / settings.period);
  const flicker = 0.8 + 0.12 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 29.7 + 1.3);
  return { lift: settings.rise * swing, brightness: Math.max(0, fade) * flicker };
}
