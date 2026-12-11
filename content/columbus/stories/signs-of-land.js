// @ts-check
/**
 * Story 1, "Signs of land" (plan §9.1). The camera, the formation, the timing and how many
 * sailors take part are Not stated; they are neutral choices. Cues name cast ids or kinds only.
 */

/**
 * Signs of land: birds pass over, a few sailors gather amidships and go back, artefacts float
 * past the bow; on Space the sailors at the rail point at them.
 * @type {import('../../../src/core/story.js').Story & { fleet: { id: string, ahead: number, starboard: number }[] }}
 */
export const STORY = {
  id: 'signs-of-land',
  title: 'Signs of land',
  date: '7–11 October 1492',
  section: 'First landing in the Americas',
  source: 'main',
  text: '…on 7 October 1492, the crew spotted "[i]mmense flocks of birds" … On 10 October, Columbus quelled a mutiny … On the next day, they saw several artefacts floating up the sea, which caused them to believe that land was nearby.',
  // One fixed medium shot off the Santa María's port beam (bearing from her heading), no orbit.
  shot: ['medium', 'santa-maria', { bearingDeg: 270, drift: 0 }],
  // Metres ahead of and to starboard of the Santa María: both further off, on the far side, in frame.
  fleet: [
    { id: 'santa-maria', ahead: 0, starboard: 0 },
    { id: 'pinta', ahead: 120, starboard: 150 },
    { id: 'nina-gomera', ahead: -110, starboard: 90 },
  ],
  cues: [
    { at: 0, do: 'flock', id: 'flock', over: 'santa-maria', seconds: 7 },
    { at: 7, do: 'gather', group: 'mutineers', ship: 'santa-maria', figure: 'crew', count: 5, place: 'amidships', level: 'main', pose: 'gather' },
    { at: 11, do: 'release', group: 'mutineers' },
    { at: 12, do: 'drift', ids: ['artefact-1', 'artefact-2', 'artefact-3', 'artefact-4'], past: 'santa-maria', where: 'bow', side: 'port' },
    { at: 18, do: 'release', group: 'spotters' },
  ],
  prompt: {
    at: 14,
    key: 'Space',
    verb: 'Spot',
    for: 'crew',
    quote: 'they saw',
    actor: { group: 'spotters', index: 0 },
    payoff: { do: 'point', group: 'spotters', ship: 'santa-maria', figure: 'crew', count: 3, post: 'rail', level: 'main', side: 'port', pose: 'point', toward: 'artefacts' },
  },
};

/** Where the artefacts come into view: metres ahead of the bow and out from its side (Not stated). */
export const DRIFT_SPOTS = [{ ahead: 9, out: 5 }, { ahead: 13, out: 9 }, { ahead: 18, out: 6 }, { ahead: 22, out: 11 }];
