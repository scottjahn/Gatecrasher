# Gatecrasher: working rules

Read `docs/MILESTONES.md` for the game, the technical choices and what to build next. Tick its boxes as things are done.

## Rules

- **The rules of the game are pure.** `src/sim/` imports nothing from outside itself and never reads a clock, `Math.random`
  or the browser. `tests/purity.test.ts` checks.
- **Drawing never changes the world.** `src/render/` reads the state it is given.
- **The game shares its address, and so its storage, with Scott's other games.** Offline copies start with
  `gatecrasher-` and saved data with `gatecrasher.`. Never clear anything else. The manifest `id` stays `/Gatecrasher/`.
- **Asset paths are relative,** because the game is served from `/Gatecrasher/`.
- **Updates never take over by themselves,** which could end a run.
- **Any window shape works.** `tests/camera.test.ts` lists the shapes.
- **Never put a real host name of Scott's server in the repository.**

## Commands

- `npm run dev`: dev server, without the offline copy
- `npm test`: unit tests
- `npm run build`, then `npm run smoke`: opens the finished build in Chrome at phone and desktop size, and offline
- `npm run preview`: serves the finished build at http://localhost:4173/Gatecrasher/
- `npm run icons`: draws the app icons again from `public/favicon.svg`
