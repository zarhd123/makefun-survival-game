# Mistvale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zarhd123/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zarhd123/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Mistvale — a survival game: gather wood and stone, craft a campfire and shelter, and survive the wolves after dark in a foggy pine valley.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network request: `game/` is plain static files (canvas 2D, synthesised WebAudio sounds, no assets). Screenshots in `screenshots/` are real renders of the game in a browser (`node capture.mjs` retakes them; `node playtest.mjs` runs the logic checks).

## How to play

- **Move** with WASD or arrow keys. **E** gathers (or sleeps beside the shelter at night). **Space** attacks. **Q** eats. **1–5** craft. **P** pauses, **M** mutes, **R** restarts.
- **Gather** wood from pines, stone from boulders, berries from bushes, fiber from dry grass.
- **Craft**: campfire (5 wood + 3 stone) — its light keeps wolves away and heals you; torch (2 wood + 1 fiber); shelter (8 wood + 4 fiber) — sleep through the night; axe (3 wood + 2 stone) — gather twice as fast; bandage (2 fiber + 1 berry).
- **Day and night**: gather by day, survive by night. Wolves hunt after dark and avoid campfire light. Hunger drains faster at night; starving hurts.
- **Win**: survive 3 nights. Die by wolf or hunger and the valley keeps you.

## Layout

- `game/src/config.js` — every tuning number the game balances on
- `game/src/random.js` — seeded random numbers, so a seed grows the same valley
- `game/src/world.js` — the valley, its resources, the day, and everything that happens in it
- `game/src/player.js` — the survivor: movement, gathering and attack targeting
- `game/src/creatures.js` — wolves: what they want at night, and how fire turns them away
- `game/src/craft.js` — the recipes and what each one does
- `game/src/daynight.js` — where the clock is, how bright the world is, what the sky looks like
- `game/src/render.js` — the valley, its creatures and the HUD, all on one canvas
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot and the one loop
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
