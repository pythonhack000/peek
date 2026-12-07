# How Peek was built with AI

Peek replaced an earlier aim game (Cloud Burst, bursting clouds with the mouse) after play testing: it was
easy to learn but did not feel like an esports skill. Peek was written by Claude Code (Anthropic's coding
agent), directed by the owner's play testing.

1. **Feedback in plain words, fixed and measured.** "The crosshair is not where my cursor is" (the screen
   scale was applied to the crosshair too), "I can't hit them" (hitboxes were the size of the thin model),
   "a far enemy flashes past, hides behind the wall, and I can still kill it" (shots ignored walls, the
   far enemy crossed its gap as fast as a close one, and in the alley the hiding spot was still in the
   street).
2. **A test for each fix.** The last one became the wall test in `tests/e2e/play.mjs`: it pushes every
   live enemy back behind its cover and shoots its head. On every map, every such shot must say COVER.
3. **Bots play every build.** The same script plays all three maps and modes, dies on purpose to check
   respawn and Survival's end, and checks One Tap refuses body shots. Screenshots of each screen are read
   back like a reviewer would.
4. **Small pure modules where it pays.** Scoring and peek timing live in `src/scoring.js` with unit tests;
   the 3D scene stays in `src/peek.js`.
