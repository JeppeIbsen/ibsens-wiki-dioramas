# Broken lombard checklist

Scale: test fixture. Every row below is wrong on purpose; checklists.test.js expects each error.

## Items

| id | item | draw | source | quote |
|----|------|------|--------|-------|
| tube.ok | tube | a smoothbore tube | lombard | "was a smoothbore cannon" |
| tube.misquote | tube | one letter changed | lombard | "was a smoothbore canon" |
| tube.order | parts | parts swapped around the ellipsis | lombard | "used as an alarm … a smoothbore cannon" |
| tube.source | tube | unknown source stem | lombard-gun | "was a smoothbore cannon" |
| tube.curly | tube | curly quotes | lombard | “was a smoothbore cannon” |
| Tube_Bad | tube | id not a dot path | lombard | "was a smoothbore cannon" |
| tube.ok | tube | duplicate id | lombard | "was a smoothbore cannon" |
| tube.short | too few cells | lombard | "was a smoothbore cannon" |

## Conflicts

| topic | main says | other source says | resolution |
|-------|-----------|-------------------|------------|

## Not stated

- sections in the wrong order
stray text
