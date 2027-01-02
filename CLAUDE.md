# Gatecrasher: working rules

Read `docs/MILESTONES.md` for the game, the technical choices and what to build next. Tick its boxes as things are done.

## Rules

- **The rules of the game are pure.** `src/sim/` imports nothing from outside itself and never reads a clock, `Math.random`
  or the browser. The same goes for `src/progress/`, which may use `src/sim/` as well. `tests/purity.test.ts` checks.
- **A save that was ever out can always be loaded.** For any change to what `src/progress/save.ts` writes, raise `VERSION`, add a
  step that brings the version before it up to date, and add an example to `tests/save.test.ts`. The old examples never change.
  Levels are saved by their file name without the number, so never rename one that is out.
- **Today's party is the same for everyone,** without upgrades or leaders. A change to `src/sim/chanceParties.ts`, `rng.ts` or `day.ts`
  gives players with the old version another party until they update. The same goes for this week's, in `weeklyParties.ts`. Its
  layouts are not left to chance but picked by `npm run weeks`, because seven days are long.
- **Drawing never changes the world.** `src/render/` reads the state it is given, and learns what happened from the first `happened` of `world.events`.
- **The game shares its address, and so its storage, with Scott's other games.** Offline copies start with
  `gatecrasher-` and saved data with `gatecrasher.`. Never clear anything else. The manifest `id` stays `/Gatecrasher/`.
- **Asset paths are relative,** because the game is served from `/Gatecrasher/`. Only the finished page names its manifest by its whole path
  (`pwa/manifestLink.ts`), or PWABuilder misses it when the address is typed without the slash at the end.
- **Updates never take over by themselves,** which could end a run. Only the map offers them.
- **The back button takes one step out** (`goBack` in `src/game.ts`), and leaves the game only from the title and the map. Whatever new
  thing opens over the game has to close there too.
- **The game never sends anything.** What goes wrong is kept on the device (`src/platform/troubles.ts`) until the player copies the report.
- **A run makes nothing new while it is under way.** Shots, guards and events are used again, and lists only trade places. Hand
  fractions over inside a kept object, not as arguments, in code that runs for every shot. `npm run bench` shows what a step costs.
- **A new thing on screen joins an instanced crowd** (`src/render/instances.ts`) and is there from the start, so that
  `Stage.prepare` readies it and nothing hitches when it appears.
- **A change to `src/sim/rules.ts` or a level needs `npm run bots`.** `best` must win every level, `random` and `idle` must lose nearly
  always from level 4 on, and `casual` (ordinary aim) should go from about 100% on the first levels to about 60% on level 10, without
  upgrades. From level 11 on the bots have what people have bought by then (`tools/usual.ts`): each world starts at about 90% and
  ends at about 60%. Real people are worse than `casual`. No place in front of a boss may be safe to stand still in.
- **A change to coins, prices or leaders needs `npm run economy`.** A `beginner` has to get through the first world without playing a level
  again for coins, in about 14 runs, and through all five in about 105. No timers, no energy, nothing to buy with money.
- **Everything that hurts is shown before it lands,** and nothing large flashes more than twice a second, because that can cause seizures.
- **The browser allows sound and vibration only after the first touch.** Nothing may ask for them earlier.
- **Every word the player sees is in `src/words.ts`,** except names and tips of levels. Words over a run have about 20 letters at most.
- **Everything drawn follows `docs/STYLE.md`,** with its colours from `src/art/style.ts`. The screens use the same ones, and a test compares them.
- **Any window shape works.** `tests/camera.test.ts` lists the shapes for the lane, and `e2e/smoke.spec.ts` those for the screens.
- **The Android app shows what is on the web,** so it only has to be built again for new icons, names, colours or display mode.
  `docs/ANDROID.md` says how. Signing keys and their passwords never go into the repository.
- **Never put a real host name of Scott's server in the repository.**

## Commands

- `npm run dev`: dev server, without the offline copy. `/levels.html` on it shows every level from above; a click plays from that spot.
  Saving a level file changes both the page and a running game, and a mistake in it shows over them. `/art.html` shows every character
  and thing close up
- `npm test`: unit tests
- `npm run build`, then `npm run smoke`: opens the finished build in Chrome at phone and desktop size, offline, and with a new
  version coming out during a run. `BROWSER_CHANNEL=msedge` before it uses Edge
- `npm run bots`: players made of code play every level and report wins and crew sizes (about seven minutes). `npm run bots -- 3 7` does two
- `npm run bots -- week`: the same for the parties for a week, one line for each twist (under a minute)
- `npm run weeks`: looks for fair layouts for those, after a change to a twist or to `src/sim/rules.ts` (about four minutes).
  `npm run weeks -- 8` does one twist, with more tries
- `npm run economy`: whole careers from an empty save: runs for each level, with and without buying, and after which run each upgrade
  comes (about four minutes)
- `npm run bench`, after a build: the cost of the rules, and the stress scene in Chrome at full and at a sixth of the processor's speed.
  On a phone: tap the version in the menu, then the frame rate, then "Stress test". Any level can be picked there too
- `npm run preview`: serves the finished build at http://localhost:4173/Gatecrasher/
- `npm run icons`: draws the app icons again from the models in `tools/iconPicture.ts`. `public/favicon.svg` is drawn by hand after them
- `npm run pictures`: takes the pictures in `public/pictures/` again, for links, shops and the README. They are not in the offline copy

## Layout

- `content/levels/`: the levels, in order of their file names, and `content/level.schema.json`, which must say the same as `src/sim/level.ts`
- `src/sim/`: `rules.ts` the numbers, with tables for weapons, guards and bosses; `state.ts` what a run is at any moment; `setUp.ts` a level
  laid out for a run; `world.ts` `step`; `crew.ts`, `guards.ts`, `shots.ts`, `things.ts` (hazards, crates and trampolines), `lights.ts` (spotlights) and `boss.ts`
  what each does in a step; `level.ts` the level format, `gates.ts` gate sums, `formation.ts` who stands where, `grid.ts` finding guards near a shot,
  `rng.ts` repeatable chance, `stress.ts` the stress test's lane, `perks.ts` what upgrades and leaders change, `chanceParties.ts` today's
  party and the endless one, `weeklyParties.ts` this week's with its twists
- `src/progress/`: `save.ts` the save and its versions, `rewards.ts` stars and coins after a run, `upgrades.ts` and `leaders.ts` the tables,
  `way.ts` which levels are open, `day.ts` the seed of a day and the number of a week
- `src/render/`: `stage.ts` canvas and camera; `scenery.ts` the place around the lane; `light.ts` sun, sky and haze; `party.ts` guests and grill smoke; `runView.ts` everything that
  moves on the lane, made of `people.ts`, `hazards.ts`, `shots.ts`, `gatePanels.ts`, `shows.ts` (light and wind) and `confetti.ts`; `figures.ts` crowds animated in the shader, `props.ts` crowds of things, `marks.ts` marks on the
  ground, `signs.ts` what is painted on gates, `instances.ts` what those share, `camera.ts` framing,
  `portraits.ts` pictures of the crew for the screens
- `src/art/`: `style.ts` the colours, `shapes.ts` soft boxes and what is made of them, `figure.ts` the character kit, `things.ts` hazards, crates
  and shots, `scenery.ts` what a place is made of, `backyard.ts`, `club.ts`, `yacht.ts`, `mansion.ts` and `moon.ts` the five places, `places.ts` which
  world has which
- `src/audio/`: `synth.ts` tones and noise, `sounds.ts` and `music.ts` the recipes, `kitchen.ts` the worker that makes them all at the start,
  `speaker.ts` plays them, `runSound.ts` which sound goes with what happened and how clearly the party is heard
- `src/game.ts` ties it all together frame by frame, `src/levels.ts` loads the levels, `src/parties.ts` what can be played: a level, today's
  party, this week's or the endless one, `src/words.ts` everything there is to read,
  `src/quality.ts` draws less on slow devices, `src/input/steering.ts` drag and keys, `src/ui/` title, `home.ts` with the map
  (`trail.ts`), the upgrades and the crew, menu, the words over the run, `result.ts` and the stress test's report, `src/platform/` offline
  copy, saved things, `progress.ts` the save in the browser, copies of it as files, sharing, settings, vibration, keeping the screen on,
  the back button, installing, and the list of what has gone wrong
- `tools/`: `bots.ts` the players made of code, `botRuns.ts` many runs at once, `botReport.ts` the report, `careers.ts` bots that play from an
  empty save on, `economyReport.ts` that report, `weekReport.ts` the search for fair weeks, `usual.ts` what people have
  bought by a level, `pool.ts` work spread over the processors, `levels.ts` reads and checks
  levels, `levelPage.ts` and `artPage.ts` the pages for looking at levels and shapes, `bench.ts`,
  `icons.ts` with `iconPicture.ts`, and `pictures.ts`. `pwa/`: the service worker and the build step that fills it in
- Raise `version` in `package.json` with each milestone; the debug numbers show it
