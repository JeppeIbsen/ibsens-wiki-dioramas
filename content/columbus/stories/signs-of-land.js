// @ts-check
/**
 * Story 1, "Signs of land" (plan §9.1, revised after Jeppe's review, 11 Dec 2026). An intro card
 * waits for Space, then four parts cut between Jeppe's favourite views (plan §7). Times are
 * seconds into each part; a part lasts 4× its own reading time (core/story.js). The formation, the
 * timing, the cuts and how many sailors take part are Not stated; they are neutral choices. Cues
 * name cast ids or kinds only.
 */

/**
 * Signs of land: birds, the mutiny (hold Space, for Columbus), the artefacts, then the fleet sails on.
 * @type {import('../../../src/core/story.js').Story & { fleet: { id: string, ahead: number, starboard: number }[] }}
 */
export const STORY = {
  id: 'signs-of-land',
  title: 'Signs of land',
  source: 'main',
  date: '7–11 October 1492',
  section: 'First landing in the Americas',
  intro: {
    date: '6 September 1492',
    section: 'First voyage (1492–1493)',
    text: '…on 6 September the ships departed San Sebastián de La Gomera for what turned out to be a five-week-long westward voyage across the Atlantic.',
    camera: 'highWide',
    key: 'Space',
    verb: 'Begin',
  },
  parts: [
    {
      id: 'birds',
      text: 'After 29 days out of sight of land, on 7 October 1492, the crew spotted "[i]mmense flocks of birds" …',
      cuts: [{ at: 0, camera: 'lowChase' }, { at: 6, camera: 'lowSide' }],
      cues: [{ at: 3, do: 'flock', id: 'flock', over: 'santa-maria', seconds: 7, ahead: -10 }],
    },
    {
      id: 'mutiny',
      text: 'On 10 October, Columbus quelled a mutiny …',
      cuts: [{ at: 0, camera: 'lowSide' }],
      cues: [{ at: 0, do: 'gather', group: 'mutineers', ship: 'santa-maria', figure: 'crew', count: 5, place: 'amidships', level: 'main', pose: 'point', toward: 90 }],
    },
    {
      id: 'artefacts',
      text: 'On the next day, they saw several artefacts floating up the sea, which caused them to believe that land was nearby.',
      cuts: [{ at: 0, camera: 'lowSide' }],
      cues: [
        { at: 0, do: 'drift', ids: ['artefact-1', 'artefact-2', 'artefact-3', 'artefact-4'], past: 'santa-maria' },
        { at: 5, do: 'point', group: 'spotters', ship: 'santa-maria', figure: 'crew', count: 3, post: 'rail', level: 'main', side: 'port', pose: 'point', toward: 'artefacts' },
        { at: 10, do: 'release', group: 'spotters' },
      ],
    },
    { id: 'end', text: '', cuts: [{ at: 0, camera: 'highWide' }], cues: [] },
  ],
  // The mutiny waits once its words are read: progress rises while Space is held and sinks slowly
  // when released; it drives the mutineers back to their posts one by one. No method is shown.
  prompt: {
    kind: 'hold',
    key: 'Space',
    verb: 'Quell the mutiny',
    for: 'columbus',
    quote: 'Columbus quelled a mutiny',
    actor: { id: 'columbus', ship: 'santa-maria' },
    part: 'mutiny',
    at: 4,
    rise: 0.25,
    decay: 0.08,
    drives: { do: 'return', group: 'mutineers' },
  },
  // Metres ahead of and to starboard of the Santa María: the others lead, so the low chase sees
  // them ahead and right of her, as in Jeppe's screenshots.
  fleet: [
    { id: 'santa-maria', ahead: 0, starboard: 0 },
    { id: 'pinta', ahead: 220, starboard: 150 },
    { id: 'nina-gomera', ahead: 100, starboard: 110 },
  ],
};

/**
 * The views by name (plan §7): kind, target, options, matched by numbers to Jeppe's screenshots
 * (fractions of the frame's height, the Santa María's masthead taken as 19.3 m):
 * - highWide (great-camera-angle3): horizon 0.43, the ship 0.05 tall at the centre, 0.63 down, port quarter.
 * - lowChase (great-camera-angleb, -4): horizon 0.46, the ship 0.20 tall, waterline 0.82 down, a third
 *   from the left, seen from the port quarter; the others ahead and right of her.
 * - lowSide (great-camera-angle2): horizon 0.47, the ship 0.32 tall at the centre, waterline 0.58 down, port side.
 * @type {Record<string, [string, string, import('../../../src/core/shot-pose.js').ShotOptions]>}
 */
export const CAMERAS = {
  highWide: ['wide', 'santa-maria', { bearingDeg: 250, distance: 780, elevationDeg: 6.5, frameDeg: 4 }],
  lowChase: ['medium', 'santa-maria', { bearingDeg: 205, distance: 183, elevationDeg: 10.8, frameDeg: 9.4, panDeg: 10 }],
  lowSide: ['close', 'santa-maria', { bearingDeg: 255, distance: 112, elevationDeg: 3.4, frameDeg: 2.4 }],
};

/**
 * Where the artefacts float when they come into view: metres ahead of and to starboard of the
 * Santa María (Not stated). Off her port beam, 46-65 m out, between her and the low side camera, so
 * they float through its foreground, left to right as she sails on, 40-55 px long at 1080p, right
 * of the article panel and above the caption card; all but the first are gone after about 9 s.
 */
export const DRIFT_SPOTS = [{ ahead: -4, starboard: -50 }, { ahead: -12, starboard: -58 }, { ahead: -12, starboard: -65 }, { ahead: -8, starboard: -54 }];
