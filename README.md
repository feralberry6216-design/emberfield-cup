[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/feralberry6216-design/emberfield-cup/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/feralberry6216-design/emberfield-cup/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Emberfield Cup

A complete 7-a-side soccer game in the browser: Emberfield (you, in red)
against Northmere (teal) in a two-half cup final under floodlights. The
whole pitch is always on screen — marked boxes, centre circle, goals with
nets, a crowd that swells as danger builds, and a scoreboard with score
and match clock that never leaves the top of the screen.

Shape a move rather than chase the ball: aimed passes to feet, through
balls into space, support runs ahead of the ball, pressing and cover when
defending, and a keeper who tracks the angle, rushes loose balls and
dives to parry. Shots rise with charge and can clang off the post;
throw-ins, corners and goal kicks restart play properly; goals bring a
celebration, confetti and a crowd roar. Half-time changes ends, and
full-time shows possession, shots, passing and tackling stats with a
rematch button. Three difficulties: Friendly, League and Cup Final.

Everything is original — invented clubs, players, boards and sounds —
and every sound is synthesised with WebAudio. No libraries, no network
requests: plain canvas and ES modules under `game/`.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint (drains stamina) |
| Mouse | Aim passes and shots (dashed arrow) |
| J or left click | Pass to the highlighted teammate · tackle when defending |
| K | Through ball into space |
| Hold L (or right mouse) | Charged shot — release to strike, aim for a corner |
| Space | Switch controlled player |
| P / Esc | Pause |
| M | Mute |
| R | Restart match |
| Enter | Kick off / rematch |

## Run it

Serve the `game/` folder with any static server, or from this repository:

```sh
node serve.ts
```

then open the printed address in desktop Chrome. `main.ts` is the
make.fun hand-in program: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored kit library.

## Layout

- `game/index.html` — page shell and canvas.
- `game/src/config.js` — pitch geometry, clubs, formations, difficulty.
- `game/src/match.js` — match phases, clock, actions, referee calls.
- `game/src/ai.js` — team shape, pressing, keeper positioning, carrier brain.
- `game/src/ball.js` — ball flight, curl, posts, goal and out calls.
- `game/src/players.js` — player bodies, steering, stamina.
- `game/src/render.js` — stands, pitch, goals, players, ball, confetti.
- `game/src/overlay.js` — scoreboard, commentary, banners, panels.
- `game/src/audio.js` — synthesised crowd, kicks, whistles and roar.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — screenshot presets (`?shot=cover|goal|title|fulltime`).
- `game/src/main.js` — fixed-step loop and wiring.
- `screenshots/` — four renders of the game (cover first).
- `shots.json` — the preset behind each screenshot.
