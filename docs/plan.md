# Ibsen's Wiki Dioramas: plan

This is the canonical plan, written by Opus on 9 Dec 2026 after a grilling session with Jeppe.
If the plan turns out wrong, change this file in the same PR and say why.
Rewritten forward on 10 Dec 2026 after the M3 token audit: stories, token rules (§12). Revised on
11 Dec 2026 after Jeppe's review of M4: camera cuts between his favourite views, about 4× the
reading time, an intro card, a hold prompt and the article panel (§6, §7, §9.1).
Agents: read `CLAUDE.md`, then your milestone issue, then only the sections it links.

## 1. What it is

A three.js browser diorama that plays the interesting stories of one Wikipedia article as short
interactive scenes. The first article is **Voyages of Christopher Columbus**, pinned at revision
1390130458 (7 Dec 2026). The audience is adults. It runs in desktop Chrome at 1080p with keyboard
and mouse. All text on screen is the article's own words. Later articles, and secondary articles
for visual detail, plug in as content.

Each story is one short passage of the article, played like reading the article while the
imagination runs. An intro card of context waits for Space; then the story cuts between Jeppe's
favourite views (high wide, low chase, low side; §7) at story moments, no other angles, for about
4× its reading time, with at most one prompt (§6). The article runs in a panel on the left.

## 2. Principles

1. **Source-strict.** Every story beat is built from verbatim sentences of the pinned revision.
   Anything that carries meaning (who, what, how many, in what order, the outcome) must be in a
   quote. Visual detail comes from sourced checklists (§5.4). What no source states is drawn
   neutral and listed under "Not stated". The source wins over drama.
2. **Valve's fun.** Gabe Newell's working definition for Half-Life: fun is how much the game
   notices and responds to what the player does. §6.1 turns this into rules.
3. **Prompts carry the story.** The key prompt is the main verb of the article's sentence, and
   you play the person the article names as doing it.
4. **Violence plays as animation.** No prompt. Gore stays tiny at this scale. The next story brings
   the prompts back, and the story's caption carries a one-line content note.
5. **A vast ocean with tiny people.** Sailors are a few pixels. The sea fills the frame.
6. **Cheap assets for an LLM.** Assets come in three levels (primitives, type builders,
   instances), so writing a new ship is a few sourced numbers. §5.
7. **Measure, don't guess.** There are no performance budgets until we have measured real scenes.
8. **Few tokens.** The project should be cheap to build with an LLM. Build only what a story shows
   at its camera. §12 has the rules.

## 3. Decisions from the grilling (9 Dec 2026)

| Topic | Decision |
|---|---|
| Audience | Adults; historical accuracy first. |
| Platform | Desktop Chrome, 1080p, keyboard and mouse. No touch. |
| Text | Only verbatim article text, shortened only with "…", under a date and section header. Exact quote and section link in the HTML source panel. |
| Strictness | Pinned revisions. Quotes are tested word for word. Precedence: main article, then the thing's own article, then its type article, then the value stated most often. Checklists never contradict main. The builder settles conflicts and gaps (§14) and lists them in the PR. |
| Violence | Animation only, tiny gore allowed, no prompt. |
| Interaction | RDR2-style prompts in the world, next to the actor. No timer, no failure, no score. History is fixed; how well you press only changes the reaction's flavour. |
| Camera | Perspective. Cuts between Jeppe's favourite views (high wide, low chase, low side; §7) at story moments, no other angles (11 Dec 2026; replaces one fixed camera). Vast ocean, tiny figures. |
| Story length | About 4× the time it takes to read the story's text (Jeppe, 11 Dec 2026: half the old speed), plus the intro and the prompt. |
| Rendering | 3D ocean and ships; camera-facing flat figures and birds; all built from code primitives. |
| UI | Aged paper with period fonts (inspired by Warcraft 2 mission briefings), drawn in the app (WebGL), not as web page elements (Jeppe, 10 Dec 2026). Kept cheap: paper and text are drawn with the 2D canvas into textures on a screen-space overlay. The article panel on the left is drawn the same way. Only the source panel is HTML. |
| Sound | Foley only, generated with Web Audio. No music for now. No MIDI, no audio files, no voices. |
| Stack | No dependencies, no build. ES modules, three.js r187 vendored, `node --test`. |
| Repo | Public `JeppeIbsen/ibsens-wiki-dioramas`. MIT for code, CC BY-SA 4.0 for `content/`. |
| Builders | Opus built M0–M3. From M4 a lean Opus session runs each step as a subagent (§12). M7 is a Sonnet trial. |
| Plan home | This repo only; no copy in the vault. |

## 4. Architecture

Status after M4 (11 Dec 2026): built are the kit, the assets, `sheet.html`, and everything for the
ocean, sky, shots, ships, figures, deck life, birds, artefacts, the light and effects. M4 added the
story data (`content/columbus/stories/`), a pure story clock (`core/story.js`, which also holds the
prompt and cue timing), the in-app paper UI overlay (`render/paper-ui.js`: caption and prompt
plate), and the main page playing the story. After Jeppe's review the story is being revised
(R1–R4 in #5: views, intro card, hold prompt, article panel). Not built yet:
`timeline`, `actions`, `text-layout`, `schema`, the text views, `audio/`, `ui/input`, `sounds/`
and `theme.js`. They are written only when a story needs them, and may end up simpler than listed
here. `docs/api.md` (generated) lists what exists.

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

## 6. Stories and interaction

A **story** is one short passage of the article, played as one scene:

- **Text:** verbatim, cut only with "…", under its date and section, as a caption revealed word
  by word, part by part. The **article panel** on the left, in the app, shows the article around
  the story (section headings and paragraphs), with the words being read highlighted in sync with
  the caption; words cut with "…" show but are not highlighted; it scrolls to keep the highlight
  in view.
- **Intro:** a card of context from the article (a jump up the article is fine), under its own
  date and section, at the high wide view. It waits for Space ("Space – Begin").
- **Parts:** the text split into fragments at story moments; each has its views and cues, and
  lasts about 4× its reading time (4 words a second), plus however long the player takes at the
  prompt.
- **Camera:** cuts between Jeppe's favourite views (high wide, low chase, low side; §7) at story
  moments, no other angles; day unless the text says night.
- **Prompt:** at most one: the main verb of the text, for the person or people the text names.
  Kinds: tap (one key) and hold (progress rises while the key is held and sinks slowly when it is
  released; done at 1). Add another kind only when a story needs it.
- **Phases:** intro (waits for Space) → parts → prompt (waits; no timer) → the remaining parts →
  end. Enter replays the story.

The prompt plate floats beside the actor: the key, the verb, and a ring that fills (with a hold's
progress).

### 6.1 Reactivity rules (Valve)

1. The world is alive before any input: crews work, birds fly, timbers creak.
2. A key press gets a visible response on the same frame: the plate presses in and the actor starts moving.
3. Partial progress means partial change in the world.
4. Something besides the actor always reacts (the fleet follows, the crew looks, birds scatter).
5. Every playthrough varies (seeded counts, timing, pitch).
6. Quality changes flavour, never outcome.
7. A wrong key still gets an answer (the actor glances), never an error buzz.
8. No failing, no score, no timer.

Controls: the prompt key, Enter to replay, M to mute (once there is sound), F3 for the
performance overlay. More (a source panel on Tab, a story list on Esc) only when Jeppe asks.

## 7. Rendering

- **Units:** metres, so sourced sizes drop straight in.
- **Camera:** perspective. Stories cut between Jeppe's three favourite views, named as data
  (`highWide`, `lowChase`, `lowSide`; screenshots `C:/Users/Jeppe/Desktop/great-camera-angle*.png`):
  - **high wide:** high up, three ships small near mid-frame, horizon about 42% from the top, vast sea;
  - **low chase:** low, behind and a little to the side of the fleet in line; the near ship about a
    quarter of the frame tall, its wake prominent; horizon about 47%;
  - **low side:** near the water, the ship broadside at medium-close range, about 20% of the frame
    wide, the crew visible; horizon about 47%.
  Shot sizes (vertical FOV 30°, 1080p), tuned in M1:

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
- **Settings:** a story names a setting from `assets/settings.js` (sea state + light + time).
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
  there; a story orders sailors to a post and pose and releases them.
- **Birds (built in M3):** one instanced flock of "v" glyphs facing the camera, wings beating in
  the vertex shader; loose clusters on a straight route, scattering from a fright and settling.
- **Things afloat and the light (built in M3):** artefacts bob on the CPU twin of the waves and
  creep downwind; the far light is a point sized in screen pixels, placed out from an observer
  and lowered by the Earth's curve like the sea.
- **Effects (built in M3):** instanced particles in three layers: blended (smoke, spray), added
  (flash), and over everything (ink marks: strokes of fixed pixel size with a paper-coloured
  halo, so a shout reads on a night sky). Smoke drifts with the wind and dims at night.
- **Paper UI (from M4):** drawn in the app, in an orthographic overlay pass after the scene. The
  caption (the story's text) and the prompt plate (at the actor's projected screen position) are
  2D-canvas drawings (paper tint, a few stains, ink text) used as textures on quads. Fonts: OFL
  only, vendored once Jeppe picks one; a system serif until then. A paper shader (fibres, rough
  edges) only if Jeppe asks for it.

## 8. Audio: foley, generated live

Sound is built per story: only the recipes the current story uses (M5 for the first story). The
list below is the palette to draw from, not a task list.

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
- Audio unlocks on the first key press.
- Synthesised foley sounds stylised. Wind, sea, creaks, booms and footsteps synthesise well;
  voices and bird calls less so.

## 9. Content: Voyage 1, as stories

Stories follow the article's order. Only the next story is planned in detail; the others are one
line each until they are next.

### 9.1 Story 1: "Signs of land" (M4, revised 11 Dec 2026)

It plays like reading the article while the imagination runs. Data:
`content/columbus/stories/signs-of-land.js`; clock: `core/story.js`.

- **Intro** (high wide; waits for Space): three small ships alone in an empty sea, no birds, the
  crews idle at the rails, looking out. Card under "6 September 1492", section "First voyage
  (1492–1493)":

  > …on 6 September the ships departed San Sebastián de La Gomera for what turned out to be a
  > five-week-long westward voyage across the Atlantic.

  Tag: "Space – Begin".
- **Story**, under "7–11 October 1492", section "First landing in the Americas": 47 words, about
  12 s to read, so about 47 s on screen plus the mutiny. Each part lasts 4× its own reading time.
  1. **Birds** (about 19 s): cut to the low chase view behind the fleet. "After 29 days out of
     sight of land, on 7 October 1492, the crew spotted "[i]mmense flocks of birds" …". The birds
     appear only now; cut to the low side view with them overhead.
  2. **Mutiny** (about 7 s plus the hold): the low side view of the Santa María. "On 10 October,
     Columbus quelled a mutiny …". Work stops; sailors leave their posts, gather amidships and
     point back east. Prompt: hold Space, *Quell the mutiny*, beside Columbus. While it is held
     the sailors return to their posts one by one; on release progress sinks slowly and they
     drift back out. No method is shown. When all are back, the story goes on.
  3. **Artefacts** (about 21 s): the low side view. "On the next day, they saw several artefacts
     floating up the sea, which caused them to believe that land was nearby." The dark objects
     float right past the camera in the foreground, 40–55 px long at 1080p, and the sailors at the
     rail point at them.
  4. **End** (high wide): the fleet sails on west. Enter replays.
- **Article panel:** the article from the departure sentence through the "First landing in the
  Americas" paragraph, with its headings; the highlight follows the caption (§6).
- **Reuses** the fleet, crews, deck life (gather, point), the flock and the drifting artefacts.
  **New in the revision:** the three views, the intro card, the hold prompt and the article panel.
- **Not stated:** the timing, the cuts, and how many sailors, birds and artefacts; the checklists
  record them.

### 9.2 Later stories

- **Story 2, "Land!" (M6):** the light at night ("like a little wax candle rising and falling"),
  Triana's shout, and Pinzón firing the lombard. Most of its visuals were built in M3.
- **Then, in article order:** the landing on 12 October, then Departure, the Antilles and the
  return, one story per passage, each about 4× its reading time. Voyages 2–4, Background and Legacy come
  later.

## 10. Testing and verification

`npm test` (= `node --test`), no dependencies:
- **sources:** every `<stem>.txt` has a `<stem>.json` with a revid, and `ATTRIBUTION.md` lists every source.
- **quotes:** every story and checklist quote is verbatim in its source (runs of whitespace ignored).
- **sections:** every story quote sits under the heading its story names.
- **checklists:** the format parses. **coverage** (from M2): every id of a built checklist resolves
  to a tag or part of the built things, or to a cast entry's setting (`core/coverage.js`). Ids a
  later milestone draws are listed as deferred, and the test fails once one resolves.
- **schema:** stories reference existing actors, shots, sounds and prompt kinds.
- **unit tests** for `core/` and `kit/`: waves, buoyancy, prompt-logic, timeline, text layout, primitives.

Visual checks are numbers, not screenshots: node tests on what each view sees (an actor's
size in pixels, whether it is inside the frame and not hidden). Screenshots multiplied the token
use in M3, so in this project an agent takes one only after asking Jeppe and saying why.
`sheet.html?view=ocean|ships|types|figures|fx` stays for Jeppe and for debugging; new sheet views
only when Jeppe asks. Jeppe watches each story on the main page.

F3 shows fps, frame ms, CPU ms, GPU ms, draw calls and triangles. A PR reports them when it adds
rendering work, read as text from the page, not from a screenshot. GPU ms is the number to trust:
fps is capped by the display and throttled when Chrome's window is covered.

## 11. Code rules

- Each function does one job, is named verb plus object, and is about 25 lines or fewer.
- `core/` and `kit/` are pure: no three.js, no DOM, no globals, no I/O.
- `content/` and `assets/` hold data and builders that return plain data; they never touch three.js.
- Side effects live only in `main.js`, `render/`, `audio/` and `ui/`.
- JSDoc types with `// @ts-check` in every file.
- Vendored files carry their source URL and version in a header comment or README.

## 12. Workflow and token rules

Few tokens is a primary goal. M3 cost 7.6M input-token equivalents (M2: 4.6M) and hit Jeppe's
5-hour usage limit, for a result he could barely see. These rules come from that audit
(10 Dec 2026).

**Scope**
- A milestone is one story, or one small thing a story needs: at most about four steps.
- Build only what the story shows at its views. The issue states each new visual's size in
  pixels at that camera; under about 15 px, use the cheapest form that reads (no rigs, no extra
  poses).
- No extras: no views beyond Jeppe's three, no night, demo cycles, sheet views or variants unless the story's text
  or Jeppe asks for them.
- The main page plays the latest story, and nothing else.

**Context**
- A lean main session runs each step as a subagent. The subagent reads `CLAUDE.md`, the issue and
  `docs/api.md`, then greps for and reads only the functions it needs, never whole files to
  orient. It ends with a commit and a hand-off of at most 200 words.
- `tools/api-map.js` generates `docs/api.md` (each export with its first JSDoc line). A step
  that changes exports regenerates it.
- Batch independent tool calls. Write each file once, whole; patch with small edits.
- Load deferred tools (Chrome) at the start of a session, never halfway: a mid-session load
  rebuilds the prompt cache.
- The issue marks each step *routine* (wiring, tests, docs: medium effort) or *design* (high).

**Checks**
- Tests and numbers (§10). No screenshots without asking Jeppe first.
- Visual work is done when its numeric checks pass and Jeppe has watched it on the main page.

**Reporting**
- Jeppe has not read the plan, the issue or the PR. Before building, say in the chat what he will
  see: the camera, the length, what happens.
- End every message with all open action items for Jeppe, and repeat them until he answers.
- Each PR reports its token use from `tools/token-audit.js`, compared with the previous milestone.

**Unchanged**
- One branch and one PR per milestone, one commit per step. Jeppe OKs before merge.
- Never read a source `.txt` whole; grep it. Never refetch a pinned source; add new ones with
  `tools/fetch-wiki.js`.
- New visual research is a Sonnet subagent that writes one checklist file (§5.4).
- Prefer changing instance settings over type builders, and type builders over the kit.

## 13. Milestones

Each milestone is a GitHub issue. Only the next one is detailed.

| M | Name | Status | Cost (M input-token equivalents) |
|---|---|---|---|
| M0 (#1) | Skeleton and source guards | done | 1.7 |
| M1 (#2) | Ocean, sky, camera | done | 3.1 |
| M2 (#3) | Shape kit and ships | done | 4.6 |
| M3 (#4) | Figures, birds, effects | done | 7.6 |
| M4 (#5) | Story 1, "Signs of land" (§9.1) | done | |
| M5 (#6) | Sound for "Signs of land": sea and wind bed, bird calls, mute | after M4 | |
| M6 (#7) | Story 2, "Land!" (§9.2) | later | |
| M7 (#8) | Sonnet trial: one story, content only, tokens compared with M6 | later | |

Cost is tokens weighted by API price (output ×5, 1-hour cache writes ×2, cache reads ×0.1), from
the session logs.

Later (no issues yet): more stories in article order, voyages 2–4, Background, Legacy, a route
map, music, narration, a second article.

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
