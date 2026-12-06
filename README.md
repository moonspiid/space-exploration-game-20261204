# Hollow Light — Cartographer's Run

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/moonspiid/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/moonspiid/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Play it in your browser:** <https://moonspiid.github.io/space-exploration-game-20261204/>

Hollow Light is a complete, original space exploration game that runs from static files with no build step, no dependencies and no network requests. Chart a star chart of procedurally generated systems, scan worlds for Aether, skim stars for fuel, land on planets and drive a rover between survey sites — all against a limited supply of cycles. Six Echoes are hidden in the outer systems; find them all before the clock runs out. Icy comets drift across the viewport — click one to harvest its core for a quick +14% fuel boost.

Everything you see and hear is synthesized at run time: vector planets and nebulae on canvas, biome-specific surfaces, particle trails, a radar sweep, and a zero-dependency Web Audio soundtrack with thrusters, sonar chimes and discovery arpeggios.

## Screenshots

| | |
|---|---|
| ![Star chart, ship and Aether readout](screenshots/c-cover.jpg) | ![Scan pulse and discovery log](screenshots/s-scan.jpg) |
| ![Charted route across discovered systems](screenshots/r-route.jpg) | ![Rover survey on a volcanic surface](screenshots/s-surface.jpg) |

## Controls

| Key | Action |
|---|---|
| Arrow keys | Thrust / drift the ship; drive the rover on a surface |
| `Space` | Scan a star system; log a site while on the surface |
| `E` | Land on / launch from a planet |
| `R` | Skim a star for fuel (once per system) |
| `V` | Mute / unmute audio |
| `1` `2` `3` | Buy Thrusters, Long Scanner or Chrono Core with Aether |
| `T` / `M` | Toggle autopilot / chart zoom |
| Click | Set a waypoint on the star chart |
| Click a comet | Harvest its icy core for +14% fuel |

## Run it locally

```sh
node serve.ts
```
Then open <http://localhost:8080> in a desktop browser. Node.js 22.18 or later is the only requirement. No packages are installed and nothing is fetched from the network.

To reproduce the entry's hand-in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts` library.

## Layout

- `game/index.html` — the offline entry page
- `game/src/` — original game modules (world generation, ship physics, rendering, audio, loop)
- `screenshots/` — four real in-game captures; the first by name is the cover
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — the make.fun hand-in and local preview server
- `.github/workflows/pages.yml` — publishes `game/` to GitHub Pages on every push to `main`

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=moonspiid&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
