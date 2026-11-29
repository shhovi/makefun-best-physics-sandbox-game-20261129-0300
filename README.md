# makefun-best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shhovi/makefun-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/shhovi/makefun-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Gizmo Yard** — a physics sandbox. Stack crates into towers, bridge the
gap with planks and rope, rope a balloon to a crate and watch it lift,
drive the Gizmo-1 cart off the launch ramp — then knock it all down with
a steel ball or a boom barrel and build it better.

A hand-written rigid-body engine (circles and oriented boxes, impulse
solver, rope and pin constraints) runs every part: weight, friction and
bounce differ per material, barrels chain-explode, balloons pop, and
gravity switches between Earth, Moon and zero. Pause into build mode to
place parts precisely, then press Play and watch the structure stand —
or collapse. Three scored challenges sit beside free play: Topple the
Tower, Stack to the Line, and Cart Flight. All art is drawn in code on a
canvas and the sound is synthesized with WebAudio. No assets, no
network: static files under `game/`.

Controls: mouse uses the selected tool (drag, spawn, rope, boom, erase) ·
R / wheel rotate a part before placing · Space pause & build · A/D drive
carts · ↑/↓ wind · G gravity · E blast at cursor · right-click erase ·
C clear · M mute.

## Run it

```sh
# Play it: serve the static game folder, then open the page in a browser.
python3 -m http.server 8080 --directory game
# -> http://localhost:8080

# Hand it in: copy game/ + screenshots/ to out/ and write the dossier.
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=kjey9p15&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
