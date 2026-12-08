# Peek

A first-person reaction drill for the Cloud9 booth. Enemies swing out from behind cover and shoot back;
you see them, flick, and fire first. Your average reaction time goes on the day's board, next to the
Cloud9 pro's.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, category 3 (Event Mini Game). Its sister
game is [Clutch or Choke](https://github.com/pythonhack000/clutch-or-choke), a crowd game on real Cloud9
rounds; the booth launcher there opens both.

- Play: https://pythonhack000.github.io/peek/
- Second screen: https://pythonhack000.github.io/peek/?board
- Video: https://youtu.be/HxJUYU3p6Qw

## How it plays

- **Three modes.** Classic: 45 seconds, every kill counts, dying costs 300 points and two seconds.
  One Tap: 45 seconds, only headshots kill. Survival: no timer, 100 HP, no healing, the peeks get faster
  until you fall.
- **Three maps.** Range: a long lane with cover close and far. Rooftop: a wide open roof with crates on
  every side. Alley: a narrow street with enemies stepping out of doorways.
- **Fair fights.** Bullets fly as tracers both ways. Walls and crates stop your shots, so an enemy you
  cannot see cannot be hit. Your reaction time starts when the enemy's head is really in view, and
  enemies far away swing out slower and hold longer than close ones.
- **After a run:** score, average reaction in milliseconds, accuracy, headshots, your rank today, how
  you did against the pro, three initials, and a QR code with a phone card.
- **Attract demo.** Left idle on the menu, a bot plays a short run by itself so people walking past the booth see the game in action.

## Controls

| Key | What it does |
|---|---|
| Mouse | Aim and shoot |
| 1 2 3 | Mode on the menu: Classic, One Tap, Survival |
| Q W E | Map on the menu: Range, Rooftop, Alley |
| Enter or click | Start |
| Esc | Back to the menu (a run left early is not saved) |
| Tab | Back to the booth launcher (when opened from it) |
| Ctrl+Shift+P | Operator: the next run is the pro's run |

## Run it

```bash
npm ci
npm run build          # dist/index.html: one file with code, font, model and music
npm test               # unit tests
npm run test:e2e       # plays every map and mode in Chromium and checks walls stop bullets (npx playwright install chromium once)
```

`dist/index.html` runs straight from the disk with no server and no internet. Open
`dist/index.html?board` on a second screen.

## How it was built

Claude Code wrote the game. Junie (JetBrains' coding agent) added the reaction breakdown, the per-mode
leaders and the rank helper, and fixed what WebStorm's code inspections found, each through
`tools/run-task.sh`, which gates every Junie task on the tests and the build. Details:
[AI_SHOWCASE.md](AI_SHOWCASE.md).

## Credits and licence

Code: MIT. Assets and fonts: see [CREDITS.md](CREDITS.md). No game assets, maps or names from any
commercial shooter are used.
