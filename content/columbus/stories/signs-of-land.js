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
      cues: [{ at: 3, do: 'flock', id: 'flock', over: 'santa-maria', seconds: 7 }],
    },
    {
      id: 'mutiny',
      text: 'On 10 October, Columbus quelled a mutiny …',
      cuts: [{ at: 0, camera: 'lowSide' }],
      cues: [{ at: 0, do: 'gather', group: 'mutineers', ship: 'santa-maria', figure: 'crew', count: 5, place: 'amidships', level: 'main', pose: 'gather', toward: 'east' }],
    },
    {
      id: 'artefacts',
      text: 'On the next day, they saw several artefacts floating up the sea, which caused them to believe that land was nearby.',
      cuts: [{ at: 0, camera: 'lowChase' }],
      cues: [
        { at: 0, do: 'drift', ids: ['artefact-1', 'artefact-2', 'artefact-3', 'artefact-4'], near: 'camera', past: 'santa-maria', where: 'bow', side: 'port' },
        { at: 5, do: 'point', group: 'spotters', ship: 'santa-maria', figure: 'crew', count: 3, post: 'rail', level: 'main', side: 'port', pose: 'point', toward: 'artefacts' },
        { at: 17, do: 'release', group: 'spotters' },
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
  // Metres ahead of and to starboard of the Santa María.
  fleet: [
    { id: 'santa-maria', ahead: 0, starboard: 0 },
    { id: 'pinta', ahead: 120, starboard: 150 },
    { id: 'nina-gomera', ahead: -110, starboard: 90 },
  ],
};

/**
 * The views by name (plan §7): kind, target, options. Provisional: all three are the M4 medium
 * shot off the Santa María's port beam until R2 matches them to Jeppe's screenshots.
 * @type {Record<string, [string, string, import('../../../src/core/shot-pose.js').ShotOptions]>}
 */
export const CAMERAS = {
  highWide: ['medium', 'santa-maria', { bearingDeg: 270, drift: 0 }],
  lowChase: ['medium', 'santa-maria', { bearingDeg: 270, drift: 0 }],
  lowSide: ['medium', 'santa-maria', { bearingDeg: 270, drift: 0 }],
};

/** Where the artefacts come into view: metres ahead of the bow and out from its side (Not stated). */
export const DRIFT_SPOTS = [{ ahead: 9, out: 5 }, { ahead: 13, out: 9 }, { ahead: 18, out: 6 }, { ahead: 22, out: 11 }];
