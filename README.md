# Ibsen's Wiki Dioramas

Small, interactive three.js dioramas of the stories inside a Wikipedia article. They are
historically strict: every line of text on screen is the article's own words, and every drawn
detail traces to a sourced checklist.

**First article:** [Voyages of Christopher Columbus](https://en.wikipedia.org/wiki/Voyages_of_Christopher_Columbus)
(pinned revision 1390130458).

**Live:** https://jeppeibsen.github.io/ibsens-wiki-dioramas/ (updates on every merge to main).
Preview sheet: [sheet.html?view=ocean](https://jeppeibsen.github.io/ibsens-wiki-dioramas/sheet.html?view=ocean).

Status: M1 (ocean, sky, camera): the page shows the open sea with a floating test box. Try
`?setting=trade-night&shot=medium`. Next: M2, ships. See [docs/plan.md](docs/plan.md) and the
milestone issues.

## Play (from M0 on)

```
npm run serve    # then open http://localhost:8080
npm test
```

Desktop Chrome, 1080p, keyboard and mouse. No dependencies and no build step.

## Licences

Code: MIT ([LICENSE](LICENSE)). Content in `content/`: CC BY-SA 4.0, from Wikipedia
([ATTRIBUTION.md](ATTRIBUTION.md)).
