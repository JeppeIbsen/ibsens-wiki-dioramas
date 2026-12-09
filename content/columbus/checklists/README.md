# Checklists

A checklist lists what a drawn thing must show, and the source for each item. It plays the role
that the AU checklist played for the face rig. Tests read these files, so keep the format exact.

## Scale rule (prevents over-detailing)

The screen is 1080p. Reference shots:

| shot   | sailor height | ship length | metres per pixel |
|--------|---------------|-------------|------------------|
| wide   | 3–5 px        | 40–60 px    | ~0.4             |
| medium | 8–12 px       | 100–140 px  | ~0.17            |

An item belongs in a checklist only if it is at least 2 px in the medium shot (about 0.35 m).
So: hull shape, castles, masts, sails, bowsprit, flags, and figure posture and carried objects are in.
Buttons, sashes, faces, planks and individual ropes are out.

## Format

```md
# <Thing> checklist

Scale: <size in the medium shot> → <what level of detail that allows>.

## Items

| id | item | draw | source | quote |
|----|------|------|--------|-------|
| hull.stern | stern | high, rounded, with aftcastle | carrack | "high rounded stern with aftcastle" |

## Not stated

- <visible detail no source states> → <neutral choice we draw>

## Conflicts

| topic | main says | other source says | resolution |
|-------|-----------|-------------------|------------|
```

Rules:
- `id` is a dot path. From M2 on, a test checks that each id resolves to a named part or a
  setting of the built asset (`santa-maria.masts` is a setting, `hull.stern` is a part).
- `source` is a file stem in `../source/` (`main`, `carrack`, `santa-maria`, …).
- `quote` is copied character for character from that file (a test checks it, ignoring runs of
  whitespace). Wrap it in plain double quotes; quotes inside it stay raw, with no backslashes.
  Use the shortest quote that proves the item. Use `…` only between two quotes that are each verbatim.
- Precedence: `main` wins, then the thing's own article, then its type article, then the value
  stated most often. A checklist item must never contradict `main`.
- Record every disagreement between sources under Conflicts, even when `main` settles it.
