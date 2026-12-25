# Gatecrasher: working rules

Read `docs/MILESTONES.md` for the game, the technical choices and what to build next. Tick its boxes as things are done.

## Rules

- **The rules of the game are pure.** `src/sim/` imports nothing from outside itself and never reads a clock, `Math.random`
  or the browser. `tests/purity.test.ts` checks.
- **Drawing never changes the world.** `src/render/` reads the state it is given, and learns what happened from `world.events`.
- **The game shares its address, and so its storage, with Scott's other games.** Offline copies start with
  `gatecrasher-` and saved data with `gatecrasher.`. Never clear anything else. The manifest `id` stays `/Gatecrasher/`.
- **Asset paths are relative,** because the game is served from `/Gatecrasher/`.
- **Updates never take over by themselves,** which could end a run.
- **A change to `src/sim/rules.ts` or `src/sim/level.ts` needs `npm run bots`.** Idle and random must never win, sensible should always
  win, and casual (ordinary aim) should win about 60 to 70% of runs.
- **Any window shape works.** `tests/camera.test.ts` lists the shapes.
- **Never put a real host name of Scott's server in the repository.**

## Commands

- `npm run dev`: dev server, without the offline copy
- `npm test`: unit tests
- `npm run build`, then `npm run smoke`: opens the finished build in Chrome at phone and desktop size, and offline
- `npm run bots`: players made of code play 40 runs each and report wins and crew sizes (about 15 seconds)
- `npm run preview`: serves the finished build at http://localhost:4173/Gatecrasher/
- `npm run icons`: draws the app icons again from `public/favicon.svg`

## Layout

- `src/sim/`: `world.ts` the state and `step`, `rules.ts` the numbers, `level.ts` what a run is made of, `gates.ts` gate sums, `formation.ts`
  who stands where, `rng.ts` repeatable chance
- `src/render/`: `stage.ts` canvas, light and scenery, `runView.ts` everything that moves, `crowd.ts` many boxes in one draw call,
  `gatePanels.ts` the gates, `camera.ts` framing
- `src/input/steering.ts` drag and keys, `src/ui/` the words over the run, `src/platform/` the offline copy, `src/main.ts` ties it together
- `tools/bots.ts` the players made of code, `pwa/` the service worker and the build step that fills it in
- Raise `version` in `package.json` with each milestone; the debug numbers show it
