# makefun-best-physics-sandbox-game-20261129-0300

[![make.fun competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shhovi/makefun-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shhovi/makefun-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Part of [make.fun](https://make.fun) — a physics sandbox game built for the
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) bounty.

## Gizmo Yard

Gizmo Yard is a 2D physics sandbox in a sunny backyard. Stack crates into a
tower, bridge a gap with a plank, float parts away with balloons, roll a cart
down the ramp, or set off a boom barrel and watch the whole yard react. The
rigid-body engine is hand-written in plain JavaScript: circles and oriented
boxes, SAT collision detection, impulses with restitution and friction, rope
and pin constraints, radial barrel blasts, and balloon lift. Sound is
synthesized with WebAudio — no audio files, no network, no libraries.

## How to play

Open `game/index.html` in a desktop browser (it runs fully offline).

- **Build mode** — press Pause (or Space), pick a part in the toolbar or with
  keys 1–6, then click the yard to place it. A dashed ghost shows the spot.
- **Play mode** — press Play and drag any part to throw it.
- **Gravity** — the Gravity button (or G) cycles Earth, Moon, and Zero-G.
- **Presets** — Tower, Bridge, and Cart ramp set up ready-made scenes.
- **Reset** — R rebuilds the tower.

Challenges, scored live in the HUD:

- **Topple the Tower** — knock every tower crate out of place.
- **Stack to the Line** — build higher than the dashed stack line.
- **Cart Flight** — launch the cart as far past the ramp as you can.

Boom barrels detonate on a hard hit and blast nearby parts outward. Balloons
rise and pop at the top of the yard.

## Running the entry program

With Node 24: `MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts` writes
`game/`, `screenshots/`, and `dossier.json` into the output directory.

## Project layout

- `game/` — the playable game (HTML, CSS, and ES modules under `game/src/`).
- `screenshots/` — renders of the game (cover, build, flight, result).
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` using `vendor/makefun-game.ts`.
- `shots.json` — the screenshot shot list.
