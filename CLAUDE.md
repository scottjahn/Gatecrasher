# Gatecrasher: working rules

Read `docs/MILESTONES.md` for the game, the technical choices and what to build next. Tick its boxes as things are done.

## Rules

- **The rules of the game are pure.** `src/sim/` imports nothing from outside itself and never reads a clock, `Math.random`
  or the browser. `tests/purity.test.ts` checks.
- **Drawing never changes the world.** `src/render/` reads the state it is given, and learns what happened from the first `happened` of `world.events`.
- **The game shares its address, and so its storage, with Scott's other games.** Offline copies start with
  `gatecrasher-` and saved data with `gatecrasher.`. Never clear anything else. The manifest `id` stays `/Gatecrasher/`.
- **Asset paths are relative,** because the game is served from `/Gatecrasher/`.
- **Updates never take over by themselves,** which could end a run.
- **A run makes nothing new while it is under way.** Shots, guards and events are used again, and lists only trade places. Hand
  fractions over inside a kept object, not as arguments, in code that runs for every shot. `npm run bench` shows what a step costs.
- **A new thing on screen joins an instanced crowd** (`src/render/instances.ts`) and is there from the start, so that
  `Stage.prepare` readies it and nothing hitches when it appears.
- **A change to `src/sim/rules.ts` or `src/sim/level.ts` needs `npm run bots`.** Idle and random must never win, sensible should always
  win, and casual (ordinary aim) should win about 60 to 70% of runs.
- **Any window shape works.** `tests/camera.test.ts` lists the shapes.
- **Never put a real host name of Scott's server in the repository.**

## Commands

- `npm run dev`: dev server, without the offline copy
- `npm test`: unit tests
- `npm run build`, then `npm run smoke`: opens the finished build in Chrome at phone and desktop size, and offline
- `npm run bots`: players made of code play 40 runs each and report wins and crew sizes (a few seconds)
- `npm run bench`, after a build: the cost of the rules, and the stress scene in Chrome at full and at a sixth of the processor's speed.
  On a phone: tap the frame rate, then "Stress test"
- `npm run preview`: serves the finished build at http://localhost:4173/Gatecrasher/
- `npm run icons`: draws the app icons again from `public/favicon.svg`

## Layout

- `src/sim/`: `world.ts` the state and `step`, `rules.ts` the numbers, `level.ts` what a run is made of, `gates.ts` gate sums, `formation.ts`
  who stands where, `grid.ts` finding guards near a shot, `rng.ts` repeatable chance, `stress.ts` the stress test's lane
- `src/render/`: `stage.ts` canvas, light and scenery, `runView.ts` everything that moves, `figures.ts` crowds of people animated
  in the shader, `shots.ts`, `confetti.ts`, `gatePanels.ts` the gates, `instances.ts` what those share, `camera.ts` framing
- `src/art/figure.ts`: people built from boxes
- `src/game.ts` ties it all together frame by frame, `src/quality.ts` draws less on slow devices, `src/input/steering.ts` drag and keys,
  `src/ui/` the words over the run and the stress test's report, `src/platform/` offline copy, saved things and keeping the screen on
- `tools/bots.ts` the players made of code, `pwa/` the service worker and the build step that fills it in
- Raise `version` in `package.json` with each milestone; the debug numbers show it
