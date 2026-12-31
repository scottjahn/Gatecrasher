# The Android app

The app is a small shell from [PWABuilder](https://www.pwabuilder.com) that opens the web version in Chrome, without its bars. The game
itself comes from https://scottjahn.github.io/Gatecrasher/ and is kept on the device after the first start.

**A push to `main` reaches the app by itself.** The map offers the new version, or it is simply there the next time the game is opened.
The APK only has to be built again when something changes that Android itself shows or decides:

- the icons, the name or the colours of the opening screen
- the display mode or the orientation
- the address of the game

## Building it

1. Enter `https://scottjahn.github.io/Gatecrasher/` on PWABuilder, with the capital G, and choose **Package for stores**, then **Android**.
2. Open all settings and check these. The rest is right as it comes from the manifest.

   | Setting | Value |
   |---|---|
   | Package ID | `io.github.scottjahn.gatecrasher`. PWABuilder may suggest `io.github.scottjahn.twa`, which is another app |
   | App name and short name | Gatecrasher |
   | App version | the `version` in `package.json` |
   | App version code | one more than the last time |
   | Display mode | Fullscreen. The bars would take room from the lane, and a drag from the edge would count as going back |
   | Status bar, navigation bar and splash colour | `#3a2466` |
   | Icon, maskable icon, monochrome icon | `icon-512.png`, `maskable-512.png` and `monochrome-512.png` in the folder of the game |
   | Signing key | **Use mine** with `signing.keystore`, once there is one. **New** only for the very first build |

3. The download has the APK, `signing.keystore`, and `signing-key-info.txt` with its passwords and the fingerprint.

**The key decides whether an update installs.** Android refuses an APK that was signed with another key until the old app is removed.
Keep the key and its passwords in two places, and never in a repository. Nobody can make the same one again.

## No address bar

Android asks https://scottjahn.github.io/.well-known/assetlinks.json whether the app may speak for the site. That file is in the
`scottjahn.github.io` repository, and has an entry for Gatecrasher. It only changes if the key does.

If the bar shows anyway: compare the fingerprint in `signing-key-info.txt` with the one in that file, then remove the app and install it
again, because Android remembers the answer.

## Builds

| Version code | App version | What was new |
|---|---|---|
| 1 | 0.5.1 or later | The first one, with the old icon |
| 2 | 0.8.0 | The final icons, also in the colours of the phone. To be built |

## Trying it on a phone

On a phone that never had the game, if there is one:

- [ ] It installs, and the icon looks right on the home screen, also with themed icons switched on
- [ ] The opening screen goes over into the game without a flash, and there is no address bar
- [ ] After the first start it opens in airplane mode
- [ ] Back pauses a run, goes on again, and leaves the game from the map
- [ ] A call, the screen lock and another app pause a run, and the sound stops
- [ ] Turning the phone and half a screen work
- [ ] After a push, the map offers the new version, and the stars are still there
- [ ] The second APK installs over the first one, and the stars are still there
