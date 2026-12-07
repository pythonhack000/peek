# How Peek was built with AI

Peek replaced an earlier aim game (Cloud Burst, bursting clouds with the mouse) after play testing: it was
easy to learn but did not feel like an esports skill. Peek was written by two coding agents, directed by the owner's play testing: Claude Code (Anthropic) built
the game, and Junie (JetBrains) added features through the same gated loop the team used for its first game.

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

## Junie's tasks

`tools/run-task.sh` sends one task to the Junie CLI, then runs `npm test` and `npm run build`. Green, and
the change is committed as "Task N by Junie"; red, and Junie gets the failure output once to fix it
without weakening the tests; still red, and nothing is committed. A staged GRID data file also blocks the
commit. Each task names the exact function, its contract and the tests it must add.

| Task | What Junie built | Commit |
|---|---|---|
| 1 | `reactionStats()` in `src/scoring.js` (average, best, spread) with tests, and BEST and SPREAD on the end screen | "reaction breakdown on the end screen" |
| 2 | `leadersByMode()` in `src/board.js` with tests, and a row of per-mode leaders on the second screen | "per-mode leaders on the second screen" |

Both passed the gate on the first try. Claude Code then reviewed the diffs and played the build in
Chromium end to end before pushing.
