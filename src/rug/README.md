# Rug Pull • Coin Catapult

Run from repository root with Node 22+.

```sh
node src/rug/build.mjs
npm ci
npm run build
node tests/rug-mint.mjs
python -m pip install playwright
python -m playwright install chromium
python tests/rug-browser.py
```

Open RugPull.html directly. For the built site run
`python -m http.server 8080 --directory dist` and open /games/rug-pull/
or /pt/games/rug-pull/. Set CHROME to an existing Chromium executable to skip
the browser download. GAME can override the standalone path.

## Reproducible shots

Drag from the sling using the offsets below in an 800-unit field.
Scale both offsets by canvas CSS width / 800. Positive Y points down.
Each level loads with this aim, so Space can also fire the reference shot.
The browser test runs the Playwright clock 608 ms before triggering an ability
during the initial 0.36x aiming window.

| Level | Coin | Drag X | Drag Y | Trigger |
| --- | --- | ---: | ---: | --- |
| Liquidity Crisis | Brick | -96 | 0 | none |
| Pump and Dump | Fizzle | -112 | 16 | split at step 26 |
| The Rug Pull | Rocket | -124 | -12 | boost at step 26 |

World coordinates are pixels. Matter velocity is pixels per 60 Hz frame,
integration runs at 120 Hz. Edit levels.js for geometry (boss last),
physics.js for contacts and abilities, input.js for controls and round flow,
draw.js for canvas art, save.js for reward rules and mint.js for the dialog.
The two Astro routes and the standalone build use the same source.
Local progress belongs to the browser origin or local file path.

matter.cjs is the unmodified matter-js@0.20.0 build/matter.min.js from npm.
Its MIT notice in MIT.txt is embedded in both builds. The rigid body solver
handles rotating contacts, friction, stacked loads and constraints for the
sticky coin, avoiding a separate collision solver and runtime CDN requests.
