# three.js r187 (vendored)

- Package: `three@0.187.0` (REVISION `187`), MIT licence (see `LICENSE`, copied from the package).
- Source: https://registry.npmjs.org/three/-/three-0.187.0.tgz
- Tarball integrity (npm registry, checked on download 10 Dec 2026):
  `sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==`
- Files copied unchanged from `package/build/`:

  | file | sha256 |
  |---|---|
  | `three.module.js` | `104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341` |
  | `three.core.js` | `613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578` |

`three.module.js` imports `./three.core.js`, so both must stay side by side. The import map in
`index.html` maps `three` to `./vendor/three/three.module.js` and `three/addons/` to
`./vendor/three/addons/` (empty until a milestone needs an addon; copy addons from
`package/examples/jsm/` of the same tarball and list them here).

Do not edit these files. To upgrade, replace both files from one tarball and update this README.
