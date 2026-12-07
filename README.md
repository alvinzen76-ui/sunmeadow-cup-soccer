# Sunmeadow Cup

[![Competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/alvinzen76-ui/sunmeadow-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/alvinzen76-ui/sunmeadow-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

## About the game

**Sunmeadow Cup** is an original top-down 2D soccer game built for the make.fun "Make the best soccer game" competition (`best-soccer-game-20261207-1600`). Take control of the **Teal Turtles** against the **Coral Comets** in fast-paced 6-a-side, 2-minute matches on a striped sunlit pitch, implemented entirely with plain static HTML, Canvas 2D, and Web Audio files under `game/`.

## How to play

Open `game/index.html` directly in any modern desktop browser — no server, package install, or build step is required.

- **WASD** or **Arrow keys** — move the highlighted Teal Turtle
- **Shift** — sprint
- **Space** — shoot
- **Click** — restart a new match after full time

## Screenshots

- `screenshots/1-kickoff.jpg` (cover) — Opening kickoff with both 6-a-side squads set on the striped pitch at 0–0 and 2:00 on the clock.
- `screenshots/2-attack.jpg` — Mid-match Teal Turtles attack dribbling just outside the Coral Comets penalty area with teammates making supporting runs.
- `screenshots/3-goal.jpg` — Goal celebration banner with the ball tucked into the Coral Comets net at 2–1.
- `screenshots/4-fulltime.jpg` — Full-time overlay showing the final 2–1 score and the click-to-restart button.

## Build and hand-in

The hand-in script runs directly on Node 22+ using only the Node standard library:

```bash
MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

When run with `MAKEFUN_OUTPUT_DIR` set (defaulting to `/output`), `node main.ts` recursively copies `game/` and `screenshots/` into the output directory in deterministic sorted order and writes `dossier.json` via `vendor/makefun-game.ts`.
