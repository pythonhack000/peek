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
| 3 | `todayPlacement()` in `src/scoring.js` with tests: rank today, the English ordinal, and the share of today's players out-reacted. It fixed a real bug: the old inline code would have printed "21TH" | "rank and percentile helper with correct ordinals" |
| 4 | Every finding from WebStorm's inspections (below), with tests for the new card encoding | "fix the WebStorm inspection findings" |
| 5 | An attract demo: after 20 idle seconds on the menu a bot plays a short run by itself. The bot's aim is a pure function, `demoStep()` in `src/demo.js` (a 300 ms reaction delay, a capped flick speed, a fire radius), with unit tests, and the e2e test checks the demo scores and gives way to a key press | "attract demo: a bot plays while the booth is idle" |

All five passed the gate on the first try. Claude Code then reviewed the diffs and played the build in
Chromium end to end before pushing. Review caught one thing in task 4: Junie followed a false positive.
WebStorm reads `Number.toLocaleString('en-US')` as a call with too many arguments, and dropping the
locale would print scores with the separators of whatever machine runs the booth. That line was put
back by hand. In task 5 review found that the demo ended on any `mousemove`, and Chrome sends one
without movement when the page under a still cursor changes: the demo would have quit the moment the
menu hid. It now ends only when the mouse really moves.

## WebStorm finds, Junie fixes

WebStorm's code inspections run headless over the project
(`inspect.sh . .idea/inspectionProfiles/Project_Default.xml out -format json`, profile committed in
`.idea`). Real problems became one Junie task with the exact file, line and expected fix; false
positives (three.js example imports it cannot resolve, CSS classes added from JavaScript) were left
alone. It found an invalid `transform` value in a keyframe, a property set twice, an unhandled promise
when the audio context resumes, deprecated `escape`/`unescape` in the phone card encoding (rewritten
with `TextEncoder` and tested against the old output so printed QR codes keep working), a whole unused
arena builder, unused sounds and a duplicate `.gitignore` line.
