# Ibsen's Wiki Dioramas: plan

This is the canonical plan, written by Opus on 9 Dec 2026 after a grilling session with Jeppe.
If the plan turns out wrong, change this file in the same PR and say why.
Agents: read `CLAUDE.md`, then your milestone issue, then only the sections it links.

## 1. What it is

A three.js browser diorama that plays the interesting stories of one Wikipedia article as short
interactive scenes. The first article is **Voyages of Christopher Columbus**, pinned at revision
1390130458 (7 Dec 2026). The audience is adults. It runs in desktop Chrome at 1080p with keyboard
and mouse. All text on screen is the article's own words. Later articles, and secondary articles
for visual detail, plug in as content.

## 2. Principles

1. **Source-strict.** Every story beat is built from verbatim sentences of the pinned revision.
   Anything that carries meaning (who, what, how many, in what order, the outcome) must be in a
   quote. Visual detail comes from sourced checklists (§5.4). What no source states is drawn
   neutral and listed under "Not stated". The source wins over drama.
2. **Valve's fun.** Gabe Newell's working definition for Half-Life: fun is how much the game
   notices and responds to what the player does. §6.2 turns this into rules.
3. **Prompts carry the story.** The key prompt is the main verb of the article's sentence, and
   you play the person the article names as doing it.
4. **Violence plays as animation.** No prompt. Gore stays tiny at this scale. The next beat brings
   the prompts back, and the chapter briefing carries a one-line content note.
5. **A vast ocean with tiny people.** Sailors are a few pixels. The sea fills the frame.
6. **Cheap assets for an LLM.** Assets come in three levels (primitives, type builders,
   instances), so writing a new ship is a few sourced numbers. §5.
7. **Measure, don't guess.** There are no performance budgets until we have measured real scenes.

## 3. Decisions from the grilling (9 Dec 2026)

| Topic | Decision |
|---|---|
| Audience | Adults; historical accuracy first. |
| Platform | Desktop Chrome, 1080p, keyboard and mouse. No touch. |
| Text | Only verbatim article text, shortened only with "…", under a date and section header. Exact quote and section link in the HTML source panel. |
| Strictness | Pinned revisions. Quotes are tested word for word. Precedence: main article, then the thing's own article, then its type article, then the value stated most often. Checklists never contradict main. The builder settles conflicts and gaps (§14) and lists them in the PR. |
| Violence | Animation only, tiny gore allowed, no prompt. |
| Interaction | RDR2-style prompts in the world, next to the actor. No timer, no failure, no score. History is fixed; how well you press only changes the reaction's flavour. |
| Camera | Perspective, chosen per beat (per story, per article). Vast ocean, tiny figures. |
| Rendering | 3D ocean and ships; camera-facing flat figures and birds; all built from code primitives. |
| UI | Drawn in WebGL as aged paper with period fonts (inspired by Warcraft 2 mission briefings). Only the source panel is HTML. |
| Sound | Foley only, generated with Web Audio. No music for now. No MIDI, no audio files, no voices. |
| Stack | No dependencies, no build. ES modules, three.js r187 vendored, `node --test`. |
| Repo | Public `JeppeIbsen/ibsens-wiki-dioramas`. MIT for code, CC BY-SA 4.0 for `content/`. |
| Builders | Opus builds M0–M6. M7 is a Sonnet trial on content only. Jeppe decides after that. |
| Plan home | This repo only; no copy in the vault. |

## 4. Architecture

```
index.html              canvas, import map, HTML source panel
sheet.html              contact sheet: assets, poses, beats, sounds, ocean presets (§10)
                        (src/sheet.js and src/sheet/*-view.js; fixed 1920x1080 canvas so pixel
                        sizes are true; ship cells are true-scale crops of a 1080p frame)
vendor/three/           three.js r187 (pinned) plus the addons we use
vendor/fonts/           OFL font files with their licences
src/
  main.js               wiring only: build modules, start the loop
  demo.js               what the page shows until chapters exist: the fleet under way, a flock,
                        artefacts, the light, a shout and a shot from the Pinta (gone in M6)
  core/                 PURE: no three.js, no DOM. Tested in node.
    waves.js            CPU twin of the ocean shader (height and normal at x,z); wave sets
    buoyancy.js         heave, pitch, roll from wave samples, damped springs
    compass.js  earth.js   bearings and world axes (+x east, -z north); horizon distance
    sun.js  clouds.js   sun from date, hour, latitude; North Star; cumulus puffs
    shot-pose.js        camera pose from shot data (§7 table)
    sailing.js          course and helm, apparent wind, yard swing, sail fill, heel, rudder
    wake.js             wake ribbon points that widen and fade; foam rim along the hull
    pose.js  figure-motion.js   pose keys, blending, events; a figure's limbs from its joints
    billboard.js        a flat figure turned to the camera: plane, layers, limb matrices
    deck-life.js        crews at work: posts, routines, walks, orders (a post, a pose, release)
    flock.js            birds in clusters along a route, wingbeat, scatter at a fright
    glow.js  particles.js   the far light's rise and fade; effect particles (burst, step, look)
    coverage.js         checklist ids → tags, part names or cast settings (§10)
    prompt-logic.js     the six prompt kinds as state machines (§6.1)
    timeline.js         chapter and beat phases (§6.3)
    actions.js          action registry: name → pure state change
    text-layout.js      word wrap and line reveal, with an injected measure function
    rng.js              seeded random numbers (variation, repeatable sheets)
    schema.js           validates chapter, beat and asset data
    checklist.js        parses checklist markdown and checks its quotes
    quotes.js           verbatim quote match (whitespace runs ignored, … splits)
    sections.js         article sections by "== Heading =="; which section holds a quote
    frame-stats.js      numbers for the F3 overlay
  kit/                  PURE shape kit: primitives → plain data (§5.1)
    shapes2d.js  solids.js  part.js   2D outlines; 3D solids, cloth, rope; part and repeat
    transform.js  flatten.js   3x4 transforms; part tree → rigid parts (one per joint)
  render/               three.js side
    stage.js            renderer, scenes, resize, render passes
    perf-overlay.js     F3 overlay (HTML: a developer tool, not paper UI)
    frame-loop.js  gpu-timer.js   loop with timing; GPU ms from timer queries
    shots.js            applies a shot pose to the camera
    environment.js      sky + ocean + lights from a setting (sea state, light, time)
    ocean.js  sky.js    projected-grid ocean; full-screen sky with sun, clouds, stars
    sky-uniforms.js  glsl/   shared sky uniforms; GLSL chunks (waves, sky colour, noise)
    floating.js         float pose of a hull on the sea
    compile.js          rigid parts → one flat-shaded mesh plus rope lines each; cloth shader
    joints.js  ships.js  wake.js   yards, rudders, flag vanes; ship actor; wake ribbon on the sea
    figures.js  crew.js   instanced camera-facing figures; a ship's crew drawn from deck life
    flock.js  fx.js     birds (wings beat in the shader); smoke, flash, splash, ink marks
    signals.js          a shout (ink marks at a head) and a lombard shot (flash, smoke, fright)
    drift.js  glow.js   things afloat that bob and creep downwind; the far light (a dot in px)
    paper.js  text.js   paper shader; canvas text → texture
    prompt-view.js  caption-view.js  briefing-view.js  strip-view.js
  audio/
    engine.js           AudioContext, buses, unlock on the first key
    synth.js            noise, tone, filter, envelope, echo building blocks
    foley.js            plays recipes by name; positional pan and gain
  ui/
    input.js            keyboard and mouse → prompt-logic
    source-panel.js     HTML panel: quote, section, revision, checklist sources, conflicts
    hotkeys.js          global keys (F3 now; Tab, M, Esc in M4)
assets/                 reusable across articles
  sea-states.js  skies.js  settings.js   trade/calm seas, day/night light, named settings
  palette.js            named colours every builder uses
  fx.js                 effect recipes: count, life, speed, drag, wind, size, colour, layer
  ships/                hull-form, hull, castles, rig, ship; carrack.js, caravel.js (§5.2);
                        deck-plan.js (decks people stand on, and posts to work at)
  props/                lombard.js, flag.js, artefact.js, glow.js
  figures/              figure.js (rig, garments, named poses), poses.js (keyframes, hand props)
  birds/                bird.js: bird() and flock()
  sounds/               foley recipes (§8)
content/<article>/
  source/               pinned article text: <stem>.txt plus <stem>.json (revid, url)
  checklists/           sourced visual checklists (format in checklists/README.md)
  cast.js               instances: Santa María = carrack({ … })
  theme.js              paper tint, fonts, ink colours for this article's era
  chapters/NN-*.js      beats (§9)
tools/
  serve.js              zero-dependency static server
  fetch-wiki.js         pins a Wikipedia article into content/<article>/source/
tests/                  node --test "tests/**/*.test.js"; helpers/ and fixtures/ beside them
```

Data flows one way: `content/` → `core/timeline` → actions → `render/` and `audio/`.
`core/` never imports from `render/`, `audio/` or `ui/`.

## 5. Assets: shapes in three levels

### 5.1 Primitives (`kit/`, written once)

- 2D: `rect`, `circle` (ellipse too), `line`, `poly`.
- 3D: `box`, `cyl`, `extrude(poly, depth)`, `loft(stations)` (for hulls), `cloth(corners)`
  (sails and flags that billow; two equal corners make a triangle), `rope(points)` (rigging, drawn
  as one-pixel lines because a real rope is far below a pixel).
- Structure: `part(name, pivot, children, { turnDeg, joint, tags })` and `repeat(n, fn)`. A part
  with a `joint` ('yard', 'lateen', 'rudder', 'vane') moves on its own; `tags` are the checklist
  ids it draws.

Each primitive returns plain data with vertices and a palette colour name per triangle.
`kit/flatten.js` merges every part without a joint into the nearest moving part above it;
`render/compile.js` turns each rigid part into one merged geometry with vertex colours.

### 5.2 Type builders (`assets/`, written once per type)

A type builder holds the anatomy of a kind of thing, as code with parameters.
- `carrack()` and `caravel()` build hull, castles, masts, yards, sails per mast, bowsprit, rudder
  and flags from about ten settings.
- `figure()` builds a figure rig: head, torso, arms, legs, and a hand slot for props.
- `bird()` and `flock()`, `artefact()` (bar, slab, lump), `glow()` (a far light), `lombard()`.
- `planDeck(ship)` reads a ship's form, castles, masts and mounts into decks and posts.

Builders also generate **neutral detail**: generic, physically necessary texture such as the
shrouds that hold a mast or the seam lines on a hull. This gives the "it's detailed" feeling for
no extra tokens per asset. Neutral detail never encodes a claim, and checklists list it under
"Not stated".

### 5.3 Instances (`content/<article>/cast.js`, written per article)

```js
export const SHIPS = {
  'santa-maria': carrack({ deck: 18.9, beam: 6, masts: 3, crew: 40 }),   // fleet-1492 ids
  'pinta': mountOnRail(caravel({ deck: 17, beam: 5.36, rig: 'square', crew: 26 }), lombard(), …),
  'nina': caravel({ deck: 15, beam: 6, rig: 'latina', crew: 26 }),
  'nina-gomera': caravel({ deck: 15, beam: 6, rig: 'square', crew: 26 }), // main: re-rigged
};
```

An instance is a handful of numbers, each traceable to a checklist id. Cast keys are the ids'
first segment, so `pinta.beam` is the Pinta's `beam` setting. `cast.js` also holds props (the
flags) and `SAMPLES`: type variants a type checklist describes but no chapter uses. The LLM writes
level 3 most often, level 2 sometimes, level 1 rarely.

### 5.4 Checklists

Format and rules: `content/columbus/checklists/README.md`. Done so far, with all quotes checked
verbatim on 9 Dec 2026: `carrack`, `caravel`, `fleet-1492`, `lombard`, `crew-1492`,
`ocean-sky`, `birds`, `taino`. The scale rule stops over-detailing: an item must be at least 2 px
in the medium shot. Each research pass is a Sonnet subagent that writes one checklist file and
returns at most a 250-word report. These passes cost 40–65k Sonnet tokens each.

## 6. Interaction

### 6.1 Prompt kinds (`core/prompt-logic.js`)

| Kind | Input | Progress | Quality (flavour only) |
|---|---|---|---|
| tap | one key | done at once | none |
| hold | hold a key for n s | rises while held, sinks slowly when released | steadiness |
| mash | repeated presses | each press adds, then decays | presses per second |
| alternate | two keys in turn (A/D) | each correct alternation adds | evenness of rhythm |
| steer | hold A or D | heading turns toward the target | how direct the turn was |
| aim | keep the mouse on a moving target, hold the left button | fills while on target | tracking accuracy |

The prompt plate floats beside the actor: a key glyph in ink on a paper tag, the article's verb,
and a ring or bar that fills.

### 6.2 Reactivity rules (Valve)

1. The world is alive before any input: crews work, birds fly, timbers creak.
2. A key press gets a visible response on the same frame: the plate presses in and the actor starts moving.
3. Partial progress means partial change in the world.
4. Something besides the actor always reacts (the fleet follows, the crew looks, birds scatter).
5. Every playthrough varies (seeded counts, timing, pitch).
6. Quality changes flavour, never outcome.
7. A wrong key still gets an answer (the actor glances), never an error buzz.
8. No failing, no score, no timer.

### 6.3 Beat phases (`core/timeline.js`)

`briefing` (chapter start) → `intro` (automatic) → `prompt` (waits) → `payoff` (scaled by
quality) → `settle` (ambient life continues; Enter to continue) → next beat → `coda` (chapter end).
A violent beat skips `prompt`.

Controls: the prompt key, Enter to continue, Backspace for the previous beat, Tab for the source
panel, M to mute, F3 for the performance overlay, Esc for the chapter list.

## 7. Rendering

- **Units:** metres, so sourced sizes drop straight in.
- **Camera:** perspective, set per beat as data, e.g. `['medium', 'santa-maria', { drift: 0.1 }]`.
  Starting values (vertical FOV 30°, 1080p), tuned in M1:

  | Shot | Distance | Sailor | Ship (19 m) |
  |---|---|---|---|
  | wide | ~850 m | 3–5 px | ~45 px |
  | medium | ~340 m | 8–12 px | ~110 px |
  | close (rare) | ~120 m | ~25 px | ~320 px |

- **Ocean (built in M1):** a projected grid: a screen-space grid whose vertices the shader casts
  onto the sea, so detail sits where the narrow camera looks, out to the true horizon of a curved
  Earth. Gerstner waves (same formula in `core/waves.js`, phases wrapped on the CPU), Fresnel
  sky reflection, sun glint, crest scatter, whitecaps and haze to the horizon colour. Each wave
  fades out when a pixel covers too much of it, measured along the wave (grazing pixels are
  long), or reflections turn to moire. Ships sample bow, stern, port and starboard and follow
  with damped springs. Wakes are foam ribbons (M2).
- **Sky (built in M1):** a full-screen pass using the same sky-colour function as the ocean's
  reflection and haze; sun by date, hour and latitude; shallow cumulus as separate puffs with
  flat bases (a flat cloud layer seen from sea level squashes to streaks); stars and the North
  Star at night. No moon is drawn, because no source states one.
- **Settings:** a beat names a setting from `assets/settings.js` (sea state + light + time).
- **Ships (built in M2):** flat-shaded low-poly; one mesh per rigid part (hull with masts, each
  yard with its sails, the rudder). Sails and flags billow and ripple in the vertex shader. Yards
  swing to meet the apparent wind within a limit (square 35°, lateen 65°) and lag behind on a
  turn; the ship heels outward on a turn and away from the wind; the rudder follows the turn.
  Rigging ropes are one-pixel lines that fade with distance. Wakes are foam ribbons laid on the
  CPU twin of the waves, nearly solid when young; seen from 3-6° above the sea they are thin
  bright lines, which is how a wake looks from that low.
- **Figures (built in M3):** flat side-on figures (limb quads, disc heads) that turn to face the
  camera around the ship's vertical axis, mirror to face their heading, and squash when seen end
  on. Instanced: one draw for limbs, one for heads, per crew. Posed from keyframes (idle, walk,
  haul, point, look, reach, clutch, gather, fire), blended over 0.35 s; walk and fire emit events.
  The crew group is a child of the ship, so figures ride and roll with it. Deck life keeps each
  sailor on one deck, walking between posts (rails, masts, bow, stern, open deck, gun) and working
  there; a chapter orders sailors to a post and pose and releases them.
- **Birds (built in M3):** one instanced flock of "v" glyphs facing the camera, wings beating in
  the vertex shader; loose clusters on a straight route, scattering from a fright and settling.
- **Things afloat and the light (built in M3):** artefacts bob on the CPU twin of the waves and
  creep downwind; the far light is a point sized in screen pixels, placed out from an observer
  and lowered by the Earth's curve like the sea.
- **Effects (built in M3):** instanced particles in three layers: blended (smoke, spray), added
  (flash), and over everything (ink marks: strokes of fixed pixel size with a paper-coloured
  halo, so a shout reads on a night sky). Smoke drifts with the wind and dims at night.
- **Paper UI:** a second orthographic pass. A paper shader draws fibres, stains and rough edges,
  and text is drawn into canvas textures.
  - **Fonts:** OFL only. M4 makes a font sheet and Jeppe picks. Headings: a rotunda-style
    blackletter if an OFL one exists, else the closest (candidates: Grenze Gotisch, Pirata One,
    UnifrakturMaguntia). Body: a readable old-style serif (IM Fell English or EB Garamond).
  - **Briefing:** full-screen paper with title, dates, and verbatim text revealed line by line;
    any key skips.
  - **Caption:** a paper slip with the beat's quote.
  - **Chapter strip:** ink date marks along the top.

## 8. Audio: foley, generated live

Web Audio is the browser's built-in sound engine: it makes sound from code, with no files. Each
sound is a short recipe:

```js
export const footstepDeck = sound({
  layers: [
    noise({ color: 'brown', filter: ['bandpass', 180, 1.2], env: [0.002, 0.07] }),
    tone({ wave: 'sine', freq: 90, env: [0.001, 0.05], gain: 0.4 }),
  ],
  vary: { pitch: 0.12, gain: 0.25 },
});
```

- **Beds** (continuous): sea and wind, driven by sea state and wind; hull creaks on random timers.
- **One-shots:** footsteps (from walk events), rope strain, sail flap, yard creak, bird calls
  and wingbeats, crowd murmur, the shout (a short voice-like burst, no words), and the lombard boom
  with an echo across the water.
- **Positional:** pan follows screen x, and gain follows distance to the camera.
- Audio unlocks on the first key, which the briefing asks for anyway.
- Synthesised foley sounds stylised. Wind, sea, creaks, booms and footsteps synthesise well;
  voices and bird calls less so.

## 9. Content: Voyage 1

### 9.1 Chapters in article order

| # | Chapter | Beats (I = interactive, A = animation) | Needs |
|---|---|---|---|
| 1 | Departure, 3 Aug – 13 Sep | leave Palos (I), Pinta's rudder breaks and is tied (I), Niña re-rigged at La Gomera (I), compass needle (I, paper inset) | island silhouettes, compass inset |
| 2 | **The crossing**, 7 – 12 Oct | §9.2 | done: checklists |
| 3 | First landing, 12 Oct | landing with flags (I), the encounter (I/A per quote) | taino (done), beach |
| 4 | Through the Antilles | Pinta separates and returns (I), Santa María aground at Christmas (I), Fort Navidad built from her timbers (I), Bay of Arrows (A) | fort, canoes |
| 5 | The return | storm and vow (I), Azores anchor cable (I), crew imprisoned (A), Lisbon (I), Palos, with kidnapped Taíno (A) | storm sea state |

Voyages 2–4, Background (Earth-size estimate, trade winds) and Legacy come later, in article order.

### 9.2 "The crossing" (the first playable slice)

Briefing, section "First voyage (1492–1493)": "Final provisions were secured, and on 6 September
the ships departed San Sebastián de La Gomera for what turned out to be a five-week-long westward
voyage across the Atlantic."

All beats come from section "First landing in the Americas".

| # | Quote (verbatim; cut with …) | You play | Prompt | Shot and time | What happens |
|---|---|---|---|---|---|
| 1 | "After 29 days out of sight of land, on 7 October 1492, the crew spotted "[i]mmense flocks of birds", some of which his sailors trapped … Columbus changed course to follow their flight." | Columbus | steer A/D: *Change course* | wide, day | Flocks stream over; sailors point, some catch birds. Holding the key turns the Santa María, then Pinta and Niña follow; yards swing and wakes curve. |
| 2 | "On 10 October, Columbus quelled a mutiny by sailors who wanted to abandon the search and return to Spain." | Columbus | hold E: *Quell the mutiny* | medium on Santa María, day | Work stops; sailors leave their posts, gather, and point back east; the murmur rises. While the key is held, sailors return to their posts one by one. No method is shown. |
| 3 | "On the next day, they saw several artefacts floating up the sea, which caused them to believe that land was nearby." | the crew | aim: *Spot the artefacts* | medium-low, day | Neutral dark shapes bob past. Each one spotted makes a sailor point. Then the crew crowds the bow looking west. |
| 4 | "At around 10:00 PM on 11 October, Columbus thought he saw a light "like a little wax candle rising and falling"." | Columbus | aim: *Watch the light* | over Columbus's shoulder, night | A faint light on the horizon rises, falls and vanishes. Keeping your aim on it fills the prompt; then it is gone, and the doubt is kept. |
| 5 | "Four hours later, land was sighted by a sailor named Rodrigo de Triana (also known as Juan Rodríguez Bermejo) aboard the Pinta. Triana immediately alerted the rest of the crew with a shout" | Triana | tap Space: *Shout* | medium on Pinta, night | A low dark strip on the horizon. The shout (sound plus ink mark), then the Pinta's crew rushes to the rail. |
| 6 | "the ship's captain, Martín Alonso Pinzón, verified the land sighting and alerted Columbus by firing a lombard." | Pinzón | hold F: *Fire the lombard* | Pinta, then pan to Santa María | Flash, smoke, and a boom echoing over the water. Birds scatter if any are near. On the Santa María, figures turn toward the Pinta. |

Coda (paper page, no prompt): "Columbus would later assert that he had first seen land, thus
earning the promised annual reward of 10,000 maravedís."

Neutral choices for this chapter are in `crew-1492.md`, `ocean-sky.md` and `birds.md`
("Not stated"), and the source panel shows them.

## 10. Testing and verification

`npm test` (= `node --test`), no dependencies:
- **sources:** every `<stem>.txt` has a `<stem>.json` with a revid, and `ATTRIBUTION.md` lists every source.
- **quotes:** every beat and checklist quote is verbatim in its source (runs of whitespace ignored).
- **sections:** every beat quote sits under the heading its beat names.
- **checklists:** the format parses. **coverage** (from M2): every id of a built checklist resolves
  to a tag or part of the built things, or to a cast entry's setting (`core/coverage.js`). Ids a
  later milestone draws are listed as deferred, and the test fails once one resolves.
- **schema:** chapters and beats reference existing actors, shots, sounds and prompt kinds.
- **unit tests** for `core/` and `kit/`: waves, buoyancy, prompt-logic, timeline, text layout, primitives.

Visual checks: `sheet.html?view=ocean|ships|types|figures|fx|ui|sounds|beats` shows everything at
fixed seeds. Agents look at it with Claude in Chrome at 1920×1080; Jeppe eyeballs each milestone.
F3 shows fps, frame ms, CPU ms, GPU ms, draw calls and triangles, and each PR reports them.
GPU ms is the number to trust: fps is capped by the display and throttled when Chrome's window
is covered.

## 11. Code rules

- Each function does one job, is named verb plus object, and is about 25 lines or fewer.
- `core/` and `kit/` are pure: no three.js, no DOM, no globals, no I/O.
- `content/` and `assets/` hold data and builders that return plain data; they never touch three.js.
- Side effects live only in `main.js`, `render/`, `audio/` and `ui/`.
- JSDoc types with `// @ts-check` in every file.
- Vendored files carry their source URL and version in a header comment or README.

## 12. Workflow and token rules

- One branch and one PR per milestone (`m0-skeleton`, `m1-ocean`, …), with one commit per step.
  Jeppe OKs before merge.
- An agent reads `CLAUDE.md`, its issue, and the plan sections the issue links. Nothing more.
- Never read a source `.txt` whole; grep it. Never refetch a pinned source; add new ones with
  `tools/fetch-wiki.js`.
- New visual research is a Sonnet subagent that writes one checklist file (§5.4).
- Prefer changing instance settings over type builders, and type builders over the kit.
- Visual work is done when its sheet view looks right, not when the code compiles.

## 13. Milestones

Each milestone is also a GitHub issue with its acceptance checks.

| M | Name | Builder | Delivers |
|---|---|---|---|
| M0 (#1) | Skeleton and source guards | Opus | layout, vendored three r187, import map, `tools/serve.js`, `tools/fetch-wiki.js`, `package.json` with test and serve scripts and no deps; sources, quotes, sections and checklist-format tests; F3 overlay; blank sky renders |
| M1 (#2) | Ocean, sky, camera | Opus | Gerstner ocean to the horizon, fog, sky, sun, night; `core/waves.js` twin and buoyancy; shot system; sea states; sheet `ocean` |
| M2 (#3) | Shape kit and ships | Opus | kit (2D and 3D), compile, carrack and caravel builders, fleet-1492 instances, billowing sails, flags, neutral rigging, wakes, turning, lombard prop; checklist-coverage test; sheet `ships` |
| M3 (#4) | Figures, birds, effects | Opus | figure rig and poses (idle, walk, haul, point, look, reach, clutch, gather, fire), deck life, footstep events, flock, artefacts, the light, smoke, flash, splash, ink marks; sheet `figures` and `fx` |
| M4 (#5) | Paper UI and prompts | Opus | paper shader, font sheet, text layout, briefing, caption, strip, prompt plate (6 kinds), input, timeline, actions, HTML source panel; dummy chapter; sheet `ui` |
| M5 (#6) | Foley | Opus | engine, synth blocks, the crossing's recipes, beds driven by sea and wind, positional audio, mute; sheet `sounds` |
| M6 (#7) | "The crossing" playable | Opus | chapter 2 end to end per §9.2 and §6.2; Jeppe plays it; tuning pass |
| M7 (#8) | "Departure" (content only) | Sonnet (trial) | chapter 1 placed before The crossing; new props and insets only; the PR compares quality and tokens with M6 |

Later (no issues yet): chapters 3–5, voyages 2–4, Background, Legacy, route map, music, narration,
a second article.

## 14. Content decisions (10 Dec 2026)

The engine is article-agnostic, so Jeppe does not want to settle small content questions. The
builder decides them: precedence first (§3), then a neutral choice. The checklist records the
choice and the PR lists it. These were the open questions from the checklists:

1. **Niña after La Gomera:** all square sails on three masts (main, read literally). The panel notes
   the caravela redonda.
2. **Niña decked or open:** decked (Caravel article: later types "had two or three masts and decks").
3. **Niña's masts:** three.
4. **Lombard:** a plain tube of about 1.5 m on a low block at the Pinta's rail, marked "Not stated".
5. **Neutral detail (§5.2):** yes, generic shrouds and hull seams as texture.
6. **Trade-wind look:** one steady northeast wind and a few shallow cumulus, marked as from the
   Trade winds article.
7. **Mutiny on the Santa María, Triana at the Pinta's bow:** yes, marked neutral.
8. **Lucayan and Taíno skin tone:** one step darker than the Spanish crew, following the only
   statement (Columbus's impression, in the Lucayan article); the source panel shows that quote.
