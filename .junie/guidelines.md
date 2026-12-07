# Peek: rules for coding agents

Peek is a first-person reaction drill for an esports booth: enemies peek from cover, the player shoots first.

- Plain JavaScript modules in src/, bundled by esbuild (tools/build.mjs) into one offline HTML file; three.js, GSAP, Web Audio.
- Scoring and timing live in src/scoring.js with tests in tests/. The 3D scene is src/peek.js, maps are src/peek-maps.js.
- Walls must stop bullets and reaction time starts only when the enemy's head is in view; tests/e2e/play.mjs checks both.
- No assets, maps or names from commercial shooters. English for code and interface text.
- Run `npm test` and `npm run build`; both must pass.
