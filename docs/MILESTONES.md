# Gatecrasher: Milestone Plan

Written 2026-12-25. Theme, art, hosting and monetisation settled the same day; see [Decisions](#decisions).

## The game

You steer a crew of uninvited misfits up the driveway of a party they weren't invited to. The crew marches and fires on its own; you only move it left and right. Gates change the crew (+10, x2, -5, new weapon), security comes down the lane to thin it out, and a boss guards the door. A run takes 60 to 120 seconds.

**The core idea: where you stand decides everything.** The crew fires straight ahead, so one drag decides what you shoot, which gate you pass through and what hits you. Shooting a gate raises its value, but every shot spent on a gate is a shot not spent on security. If a new feature doesn't make that choice more interesting, it doesn't go in.

| | |
|---|---|
| Controls | One-thumb drag on touch; mouse drag or A/D and arrow keys on desktop |
| View | 3D chase camera on a portrait lane; wider windows show more party on either side |
| Tone | Slapstick. Nobody dies: beaten guards burst into confetti |
| Platforms | Desktop and mobile browsers, installable PWA, Android app |
| Price | Free. No ads, no purchases |

### Theme, first draft

| In the game | At the party |
|---|---|
| Crew | Misfits in bad costumes |
| Weapons | Confetti cannon (steady), party popper (wide, short range), cake launcher (explodes), disco laser (pierces a line) |
| Hordes | Bouncer (basic), runner on roller skates (fast), doorman with a serving tray (shield), piñata (explodes), photographer (flash from range) |
| Gates | Guest-list arches, with the number on the banner |
| Hazards | Rolling speakers, champagne towers, sprinklers |
| Worlds and bosses | Backyard barbecue (Angry Dad, then the Head of Security), nightclub (the DJ), yacht (the Captain), mansion gala (the Host) |
| New in each world | Nightclub: spotlights in which the crew throws faster. Yacht: wind that carries the shots. Mansion: guests in masks, who join a crew that does not hit them |

## Technical approach

| Area | Choice | Reason |
|---|---|---|
| Language and build | TypeScript, Vite, Vitest | Same stack as Warstory |
| Rendering | three.js with `WebGLRenderer` | Widest Android coverage; WebGPU isn't reliably faster for this kind of scene |
| Art | Built in code from simple shapes | No model files, no licences, tiny download |
| Crowds | One instanced mesh per character type; the vertex shader swings the limbs | One draw call per type, and no animation files |
| Sound | Synthesised in code | Same as your other games |
| Simulation | Fixed 60 Hz step, seeded random, no three.js imports | Tests, bots and any future server can run it without a screen |
| UI | HTML/CSS over the canvas | Sharp text, accessible, easy to lay out for phones |
| Levels | JSON files checked against a schema | Levels can be changed without touching code |
| Saves | Local, versioned, with migrations | No account or server needed |
| Hosting | GitHub Pages at `scottjahn.github.io/Gatecrasher`, deployed by GitHub Actions | Same as your other games |
| Android | PWABuilder package, `io.github.scottjahn.gatecrasher` | Follows your other Android apps; nothing to install on this machine |

```
src/sim/      game rules (pure TypeScript)
src/render/   three.js scene, crowds, effects
src/art/      characters, scenery and gates built in code
src/ui/       menus, HUD
src/input/    touch, mouse, keyboard
src/audio/    synthesised music and sound
src/platform/ saves, install, updates, pause
content/      levels (JSON) and their schema
tools/        bots, balance reports, level page
```

### Sharing an address with your other games

Every game under `scottjahn.github.io` shares one pool of browser storage, so Gatecrasher must stay in its own corner:

- Save keys start with `gatecrasher.` and offline copies with `gatecrasher-`. The game never clears anything else.
- Build paths are relative (`base: './'`), and the service worker covers only `/Gatecrasher/`.
- World of War used to delete the offline copies of every other game with each of its updates. Since its commit `6e540af` it only deletes its own.
- Gatecrasher's own service worker refills its offline copy whenever it finds files missing.

### Performance targets

These are goals, not measurements. M2 proves or revises them.

| Target | Value |
|---|---|
| Frame rate on a mid-range Android phone | 60 fps, never below 45 in the worst scene |
| On screen at once | 150 crew, 400 security, 300 projectiles |
| Draw calls | Under 100 |
| Whole download | Under 2 MB |
| Continuous play | 15 minutes without the frame rate dropping from heat |

Crews larger than 150 show as stronger members rather than more bodies, so the count can keep growing without costing frames.

## Milestones

Sizes are relative effort. Every milestone ends with a build on a real Android phone; a desktop browser in phone mode doesn't count.

| # | Milestone | Size | Done when |
|---|---|---|---|
| M0 | Foundation | S | An empty scene is installed on your phone from the public address |
| M1 | Grey-box core loop | M | One run is fun with nothing but boxes |
| M2 | Crowds at scale | M | Worst-case scene holds the frame rate on your phone |
| M3 | Combat depth and level tools | L | Ten different levels exist as data, checked by bots |
| M4 | Vertical slice | L | The backyard barbecue looks and sounds finished; new players replay it |
| M5 | Progression | M | There is a reason to come back tomorrow |
| M6 | Full content and balance | L | All four worlds playable, difficulty curve measured |
| M7 | Web launch | M | 1.0 is public, works offline, updates safely |
| M8 | Android app | S | Installed on your phone, full screen, no browser bar |
| M9 | After launch | ongoing | Whatever sounds fun next |

### M0: Foundation

- [x] Vite, TypeScript (strict), Vitest and one Playwright smoke test
- [x] GitHub Actions: type check, test and build, then deploy to Pages; a failing test stops the deploy
- [x] GitHub Pages switched on for the repo (your step, in the repo settings)
- [x] Web manifest, placeholder icons, service worker with its own cache prefix
- [x] Fixed-step loop with rendering separated from simulation
- [x] Debug overlay: fps, frame time, draw calls, entity counts

**Exit:** the game installs from `scottjahn.github.io/Gatecrasher` onto an Android phone, opens full screen, and opens again in airplane mode.

### M1: Grey-box core loop

- [x] Relative drag steering, plus mouse and keyboard
- [x] Crew that marches, holds formation and auto-fires
- [x] Gate pairs: add, subtract, multiply, divide; shooting a gate raises its value
- [x] One enemy type in hordes; contact trades one for one
- [x] One simple boss, win and lose screens, instant restart
- [x] Unit tests for gate maths, collisions and same-seed-same-result

**Exit (go/no-go):** at least three of five people start another run without being asked. If they don't, change the core and repeat M1. No art or menus until this passes.

### M2: Crowds at scale

- [x] Instanced crowd renderer with run, throw and burst animation in the shader
- [x] Pooled entities and a spatial grid, with next to no new memory used during play (under three kilobytes a step in the stress test)
- [x] Stress scene at the full on-screen targets, plus a repeatable benchmark
- [x] Automatic quality levels: resolution, shadows, effects
- [x] Recovery when Android drops the graphics context in the background

**Exit:** the stress scene meets the targets on your phone for 15 minutes. If it can't, lower the on-screen numbers here, before levels are designed around them.

### M3: Combat depth and level tools

- [x] Gates: weapon, fire rate, moving, locked until shot open, hidden value, risk/reward pairs
- [x] Four weapons that change where you want to stand
- [x] Five enemy types, hazards and breakable crates
- [x] Two bosses with readable attack patterns
- [x] Level format, schema check, live reload and an in-browser level preview
- [x] Bots (best-path, greedy, random) that play every level and report win rates

**Exit:** ten distinct levels. The best-path bot beats all of them, and the random bot loses most from level 4 on. `tests/played.test.ts` checks this.

### M4: Vertical slice

- [x] Style sheet first: palette, proportions, outline and lighting rules that every shape follows
- [x] Character kit in code: bodies, heads, hats and props that combine into crew and security
- [x] Backyard barbecue scenery, gates and Angry Dad finished
- [x] Impact: hit flashes, gate shatter, count pop, confetti, screen shake, haptics
- [x] Synthesised music and sound, unlocked on first touch
- [x] Title, HUD, pause and results screens at phone and desktop sizes
- [x] First 60 seconds teach the game with almost no text
- [x] Trial Android build from PWABuilder

**Exit:** ten people who haven't seen the game play it unaided. Most finish level 3 and choose to keep going. If the code-built art doesn't look good enough here, change the style now, before three more worlds use it.

### M5: Progression

- [x] Coins from runs; permanent upgrades (starting crew, power, fire rate, coin bonus)
- [x] World map with stars and replayable levels
- [x] Unlockable crew characters with small gameplay differences
- [x] Endless mode and a daily party that gives everyone the same seed
- [x] Versioned saves with migration tests and export/import
- [x] Economy simulator that reports how many runs each upgrade takes

With nothing to sell, upgrades are paced purely for fun: no timers, no energy, no grind walls.

**Exit:** a fresh save reaches the end of world 1 without replaying levels for coins, and a save from an older build loads correctly. `tests/played.test.ts` and `tests/save.test.ts` check this. In the simulation, a beginner gets there in 14 runs with 14 of the 40 upgrades.

### M6: Full content and balance

- [x] Four worlds of ten levels, each adding one new mechanic and its own boss
- [x] Difficulty curve tuned from bot reports
- [ ] Difficulty curve checked by people
- [x] Settings: volume, haptics, reduced motion, drag sensitivity
- [x] Gates readable by shape and symbol as well as colour
- [x] All text in one file (`src/words.ts`; names and tips of levels are in the level files)

**Exit:** content freeze. Every level is beatable with the upgrades a normal player would have, with no difficulty spikes in playtests. The first half is checked by `tests/played.test.ts`; the playtests are still to come.

The Head of Security was to be the boss of the nightclub, but he already guards the door of level 10. The DJ took his place.

### M7: Web launch

- [x] Full offline play; updates apply between runs, never during one (the map offers them, and `e2e/update.spec.ts` tries it)
- [x] World of War's offline-copy bug fixed (see [above](#sharing-an-address-with-your-other-games))
- [x] Install prompt after a good moment, not on first load: after the third, tenth and twentieth level won, and always in the settings
- [x] Pause on calls, tab switches and screen lock; Android back button pauses
- [x] Safari and Firefox, tried by hand
- [ ] Device pass: low, mid and high Android, and a tablet
- [x] The same in Chrome and Edge on a computer, by the browser tests
- [x] On-device error log with a "copy report" button; nothing is sent anywhere
- [x] README, credits and a share image

On a real phone, look above all at what a computer cannot show: the back button, a call during a run, the screen lock, and installing.
On an iPhone the installed game has a save of its own, which the browser cannot hand over; the game says so.

**Exit:** a week of play by you and your testers with no lost saves and no crashes. "Copy report" in the settings tells, also when the phone
ended the game during a run.

### M8: Android app

- [x] Final icons, splash screen and full-screen setting ([`ANDROID.md`](ANDROID.md) has every setting)
- [ ] APK from PWABuilder as `io.github.scottjahn.gatecrasher`, built again with the final icons and the same key
- [ ] Signing key backed up in two places
- [x] Gatecrasher's fingerprint added to `.well-known/assetlinks.json` in the `scottjahn.github.io` repo, next to your other apps
- [x] Any window shape works, because newer Android versions can ignore portrait lock on tablets
- [ ] The list in [`ANDROID.md`](ANDROID.md#trying-it-on-a-phone) gone through on a phone

**Exit:** the APK installs on a phone that never had a test build, opens with no browser bar, and picks up a web update by itself.

### M9: After launch

- [x] A party for each week, with one of ten twists, such as nothing but cake, wind that never stops, or gates that do not say what they do.
  It is the same for everyone from Monday to Sunday, and a year goes by before one comes back. Bots picked the layouts, so that no week
  is hopeless or won by standing still
- [ ] Next: new worlds, translations, or either of the two below

**Multiplayer.** A small server you host, set up like Accord, Frontline 1944 and Warstory: a Docker image published by GitHub Actions, running behind Caddy, with its address kept out of the repo. Because the rules run without a screen, the server can use the same code. Good first steps are a shared daily leaderboard, then two crews racing the same seed.

**Google Play.** Not part of 1.0. If you want it later:

- New apps must [target Android 16 (API 36)](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en).
- Personal developer accounts created after 13 November 2023 need [12 testers opted in for 14 days straight](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) before applying for production.
- Google signs the store version with its own key, so [that fingerprint](https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs) goes into `assetlinks.json` too.
- Check the name first: Gatecrasher is also a British club brand.

## Decisions

| Decision | Settled | Consequence |
|---|---|---|
| Web address | `scottjahn.github.io/Gatecrasher` | Shares storage with your other games |
| Theme | Party crashers | Slapstick weapons, no gore |
| Art | Built in code | Style sheet and character kit come first in M4 |
| Monetisation | None, ever | No ads, purchases or tracking |
| Multiplayer | Not in 1.0; self-hosted server if added | Simulation stays free of browser code |
| Google Play | **Assumed no**; the app is an APK you install directly | Decide by M8; adds store listing and tester work |

## Main risks

| Risk | Handled in |
|---|---|
| The core loop isn't fun | M1 go/no-go, before any art |
| Phones can't draw the crowds | M2, before levels depend on the numbers |
| Code-built art looks plain or samey | Style sheet and character kit in M4, judged on one world |
| It feels like every other gate runner | Shoot-the-gate trade-off in M1, positioning weapons in M3, theme in M4 |
| Levels are unfair or trivial | Bots from M3, people in M4 and M6 |
| Scope grows | Four worlds is the 1.0 limit; everything else goes to M9 |
