# Gatecrasher

![A crowd in party hats throws cakes up a garden path, under the name of the game](public/pictures/share.jpg)

Get your crew of misfits into parties nobody invited them to. They march and throw by themselves; you only decide where they go. That
decides everything: what they hit, which gate they take, and what hits them.

**Play:** https://scottjahn.github.io/Gatecrasher/

It runs in the browser on phones and computers, and it is free, without ads or anything to buy.

| | | |
|---|---|---|
| ![Two gates on the way to the yacht](public/pictures/yacht.jpg) | ![The DJ guards the door of the nightclub](public/pictures/club.jpg) | ![Guests and guards in a spotlight at the mansion](public/pictures/mansion.jpg) |
| ![A trampoline throws the crew over trouble on the moon](public/pictures/moon.jpg) | ![A crew of misfits on the way to a barbecue](public/pictures/backyard.jpg) | ![The map of all parties](public/pictures/map.jpg) |

## How to play

- **Steer** by dragging anywhere on the screen, or with the arrow keys or A and D.
- **Gates** change the crew. Shoot one and it gets better, but whatever flies at a gate does not fly at a guard.
- **Red ground** is about to hurt. Get off it.
- **The boss** at the door has to go down before anyone gets in.
- The more of you get in, the more stars. Stars bring new leaders for the crew, and coins buy upgrades.

There are fifty parties in five places, a new one every day, one with a twist every week, and one that never ends. Those of the day
and the week are the same for everyone.

On a computer, Escape or P pauses. On Android the back button does.

### Install it

- **Android, Chrome and Edge:** choose **Install** in the settings of the game, or in the menu of the browser.
- **iPhone and iPad:** open the Share menu and choose **Add to Home Screen**. The app starts with a save of its own, so take yours along
  with **Keep a copy** and **Load a copy** in the settings.

It plays offline. When there is a new version, the map offers it.

### Something wrong?

**Copy report** in the settings puts what has gone wrong on the clipboard. Paste it into an
[issue](https://github.com/scottjahn/Gatecrasher/issues). The game itself never sends anything anywhere, and the save stays on the device.

## Working on it

Needs [Node](https://nodejs.org) 24, and Chrome for the browser tests. Run `npm install` once.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server. `/levels.html` on it shows every level from above, `/art.html` every character and thing |
| `npm test` | Unit tests, with bots that play every level |
| `npm run build`, then `npm run smoke` | Plays the finished build in Chrome, also offline |
| `npm run bots` | How hard every level is, for players made of code. `npm run bots -- week` does the parties for a week |
| `npm run economy` | How many runs the levels and upgrades take |
| `npm run bench` | What the rules and the drawing cost |
| `npm run pictures` | Takes the pictures on this page again |

[`docs/MILESTONES.md`](docs/MILESTONES.md) has the plan, [`docs/STYLE.md`](docs/STYLE.md) says how things look,
[`docs/ANDROID.md`](docs/ANDROID.md) how the Android app is built, and [`CLAUDE.md`](CLAUDE.md) has the rules for changes and what is where. Every push to `main` is tested and then goes live.

## Credits

Made by Scott Jahn. Everything you see and hear is made by the code in this repository; there are no picture, model or sound files in
the game. The 3D drawing uses [three.js](https://threejs.org), under the [MIT licence](https://github.com/mrdoob/three.js/blob/dev/LICENSE).
