# CLAUDE.md

A three.js browser diorama that plays the stories of one Wikipedia article as short interactive
scenes. First article: Voyages of Christopher Columbus. No dependencies, no build step.

## Read first, and only this
1. Your milestone issue on GitHub (`gh issue view N`).
2. The sections of `docs/plan.md` the issue links. The plan is canonical; do not read all of it
   unless the issue says so.

## Run
- Serve: `npm run serve`, then open http://localhost:8080 (ES modules do not load from file://).
- Tests: `npm test` (node --test). Run them before every commit.
- Visual check: `sheet.html?view=<name>` at 1920×1080.

## Rules (details in plan §11 and §12)
- Every on-screen text is a verbatim quote from `content/<article>/source/`; tests check it.
  Never paraphrase, never invent names, dialogue, numbers or details.
- Source precedence: main article, then the thing's own article, then its type article, then
  the value stated most often. A checklist never contradicts main. Report conflicts to Jeppe.
- Never read a source `.txt` whole: grep it. Never refetch a pinned source.
- `core/` and `kit/` are pure (no three.js, DOM, globals or I/O). Side effects only in
  `main.js`, `render/`, `audio/`, `ui/`.
- One job per function, named verb plus object, about 25 lines or fewer. JSDoc plus `// @ts-check`.
- No npm dependencies. Vendored files record source URL and version.
- Visual work is done when its sheet view looks right.

## Workflow
- One branch and one PR per milestone (`m0-skeleton`, `m1-ocean`, …), one commit per step.
- If the plan is wrong, fix `docs/plan.md` in the same PR and say why.
- Ask Jeppe before installing anything outside the repo, loosening a test, or drawing something
  no source supports.
- Keep `ATTRIBUTION.md` and the in-app credits current (CC BY-SA 4.0 for `content/`).
