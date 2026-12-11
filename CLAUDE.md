# CLAUDE.md

A three.js browser diorama that plays the stories of one Wikipedia article as short interactive
scenes. First article: Voyages of Christopher Columbus. No dependencies, no build step.

## Read first, and only this
1. Your milestone issue on GitHub (`gh issue view N`).
2. The sections of `docs/plan.md` the issue links. The plan is canonical; do not read all of it
   unless the issue says so.
3. `docs/api.md` (from M4) for what exists. Grep and read only the functions you need; never read
   whole files to orient.

## Run
- Serve: `npm run serve`, then open http://localhost:8080 (ES modules do not load from file://).
- Tests: `npm test` (node --test). Run them before every commit.
- API map: `npm run api` regenerates `docs/api.md`; run it after changing exports.
- Tokens: `node tools/token-audit.js <session.jsonl> <session-dir>` (optional `--from`/`--to` ISO) for the PR's token report.
- Visual checks are numbers and tests (plan §10). No screenshots without asking Jeppe first.

## Rules (details in plan §11 and §12)
- Every on-screen text is a verbatim quote from `content/<article>/source/`; tests check it.
  Never paraphrase, never invent names, dialogue, numbers or details.
- Source precedence: main article, then the thing's own article, then its type article, then
  the value stated most often. A checklist never contradicts main.
- Settle content conflicts and gaps yourself (precedence, then a neutral choice), record them in
  the checklist and list them in the PR. Jeppe cares about an article-agnostic engine, not small
  content questions (plan §14).
- Never read a source `.txt` whole: grep it. Never refetch a pinned source.
- `core/` and `kit/` are pure (no three.js, DOM, globals or I/O). Side effects only in
  `main.js`, `render/`, `audio/`, `ui/`.
- One job per function, named verb plus object, about 25 lines or fewer. JSDoc plus `// @ts-check`.
- No npm dependencies. Vendored files record source URL and version.
- Visual work is done when its numeric checks pass and Jeppe has watched it on the main page.

## Workflow
- One branch and one PR per milestone (`m0-skeleton`, `m1-ocean`, …), one commit per step.
- If the plan is wrong, fix `docs/plan.md` in the same PR and say why.
- Ask Jeppe before installing anything outside the repo or loosening a test. A detail no source
  states needs no ask: draw it neutral and list it under "Not stated".
- Keep `ATTRIBUTION.md` and the in-app credits current (CC BY-SA 4.0 for `content/`).

## Token rules (plan §12)
- Few tokens is a primary goal. A milestone is one story: build only what its cuts between
  Jeppe's favourite views (high wide, low chase, low side; plan §7) show at story moments, no
  other angles, for about 4× the text's reading time. No night, demo cycles, sheet views or
  variants unless the text or Jeppe asks.
- Each step runs as a subagent with a fresh context (this file, the issue, `docs/api.md`) and ends
  with a commit and a hand-off of at most 200 words.
- Batch tool calls; write each file once. Load the Chrome tools at the start of a session or not at all.
- Jeppe has not read the plan, the issue or the PR. Before building, say in the chat what he will
  see; end every message with his open action items, repeated until he answers.
- Each PR reports its tokens (`tools/token-audit.js`), compared with the previous milestone.

## Lessons from earlier milestones
- M0: Some working-tree files are CRLF (Jeppe's git has `core.autocrlf=true`) though git stores LF.
  Parsers split on `/\r?\n/`. Write files as UTF-8 with LF (in Python: `encoding='utf-8',
  newline='\n'`); a Latin-1 `taino.json` once slipped in, and names like Taíno and Niña are where it breaks.
- M0: Count and look up content with `src/core/` (checklist, sections, quotes), not grep or awk:
  the checklist README has an example row inside a code fence.
- M0: Only the Items `quote` column of a checklist is tested; quotes in Conflicts and Not stated are not.
- M0: A 1920×1080 Chrome window gives a viewport of about 1883×910, so pixel sizes come out
  about 16% small. The sheet should draw a fixed 1920×1080 canvas (scaled to fit) so px checks are exact.
- M0: Claude in Chrome tracks console messages only after the first `read_console_messages`
  call: call it, reload, then read.
- M0: fps is capped by the display (144 Hz here). In PRs, compare cpu ms, draw calls and triangles.
- M0: `node --test tests/` fails on Node 24, hence the glob in `npm test`. Tools use
  `import.meta.main` (Node 24 or later).
- M1: Chrome throttles a covered window's animation frames to about 1.5 per second while
  `document.visibilityState` still says "visible". Read GPU ms (F3), not fps. To check rendering
  speed for real, Jeppe must have the window in front.
- M1: Stopping a background `npm run serve` task can leave its node process listening on 8080.
  Check `netstat -ano | grep :8080` and stop that PID if it is yours.
- M1: Shaders: compare against the CPU twin in tests, and judge the look only on the sheet at
  1920x1080. Aliasing (moire on the sea) showed only in the browser.
- M2: Node cannot resolve the bare `three` import. Tests that need three import
  `../vendor/three/three.module.js`, and `render/` stays out of node tests. Keep logic in
  `core/`, `kit/` and `assets/` so it can be tested.
- M2: A part's `tags` are the checklist ids it draws, and `tests/coverage.test.js` checks them.
  When a new thing is built, tag its parts and add its checklist to `BUILT` there.
- M2: Joints (yards, vanes) ease in from angle 0 after a page load, so a screenshot taken in the
  first second shows them mid-swing. Wait a few seconds before judging them.
- M2: A wake seen from 3-6° above the sea is only 1-2 px tall. Judge wakes on the wide shot
  or a sheet cell, not in a close beam view.
- M3: Screenshot zooms are downsampled, so 4-px marks vanish in them. To judge a few pixels,
  scale the canvas in the page: `#board` (sheet) or `#stage` (main) gets `style.transform =
  translate(...) scale(4)` and `style.imageRendering = 'pixelated'`, then take a screenshot.
- M3: `read_console_messages` also lists exceptions from earlier pages in the tab. Check the
  timestamp before chasing one.
- M3: A quad built in a shader from a direction (dir, across) must keep its winding: across is dir
  turned clockwise. Turned the other way it is mirrored, and FrontSide culls it without a word.
  GLSL `smoothstep` with edge0 > edge1 is undefined; write `1.0 - smoothstep(a, b, x)`.
- M3: Effects come and go, so time sheet cues to them and inspect state, not luck: a temporary
  `globalThis.__fx = world` in the view, then in `javascript_tool` use top-level `await` (a bare
  promise returns `{}`) to wait for the moment before taking the screenshot. Remove the hook.
- M3: Sailors keep to their own deck (there are no ladders). A prop that a named person works
  must stand on that person's deck, as the Pinta's lombard stands on Pinzón's aft deck.
- M3: The first animation frame's timestamp can come before `performance.now()` at setup, so
  the frame loop clamps t and dt at 0.
- M3 token audit: 7.6M input-token equivalents, mostly from one ever-growing context, screenshot
  tuning, and scope nobody asked for (camera angles, night, an 80 s demo cycle). Hence the token rules.
- M4: Frame checks need no three.js: `core/shot-pose.js` `projectPoint` projects a world point
  through a shot pose. Keep story placement data (like `DRIFT_SPOTS`) in the story file, not in
  `main.js`, so node tests can read it (`tests/story-frame.test.js`).
- M4: At the medium shot (340 m) a sailor is about 9 px tall, an artefact 4-9 px and a bird 2-11 px.
  Small things need a closer shot or a story-driven prompt plate to be noticed.
- M4: Hotkeys listen on `window`; a keydown dispatched on `document` bubbles there too, so
  dispatching on both toggles F3 twice. Dispatch once, on `window`.
- M4 R4: Something the viewer must notice needs about 40 px at 1080p. In the low side view (7 m up)
  the sea 45-65 m out is the foreground: a 1 m object there is 40-50 px, below the ship and above
  the caption card. Place it by projecting candidate spots (`projectPoint`) before touching sizes.
- M4 R4: The camera follows the ship, so world-fixed things cross the frame at her speed: at 50 m
  out, 3 m/s is about 100 px a second. Time a part's cues (who points, and until when) to that.
- M4 R4: With the article panel and the caption card on screen, "in frame" is not enough. Frame
  checks also keep things out of `panelRect` and the card; render/ cannot run in node, so the
  test copies both rectangles.
