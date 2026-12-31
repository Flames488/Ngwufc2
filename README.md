# STRIKE 27 — Upgraded Football Game

A browser-based, single-player 7-a-side football game built with Three.js and browser ES modules. It includes two playable modes, tactical formations, support runs, player switching, player ratings, referee cards, touch controls, AI opponents, and an animated 3D stadium.

## Development and production build

Install the locked dependencies and run the Vite development server:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite (normally <http://localhost:5173>). Three.js is bundled from the lockfile; the game does not need a runtime CDN connection.

Create and preview a production build:

```bash
npm run build
npm run preview
```

The static site is written to `dist/` and can be deployed to any static HTTPS host. `npm run serve` remains available for a local server on port 8000.

## Verification

```bash
npm test
npm run test:e2e
```

The Node suite covers gameplay rules and helpers. Playwright builds the production site, then exercises it in desktop Chromium and mobile landscape/portrait contexts, including touch controls, menus, pause, offline startup, settings, and HUD fit. GitHub Actions runs tests, a production-dependency audit, browser checks, and builds an artifact on pushes and pull requests.

## Controls

- Desktop: WASD move, Shift sprint, E pass, Q through ball, hold/release Space to shoot, H to jump and head an aerial ball, F skill, C slide tackle, SWITCH button or Tab to select the closest available teammate, and CAM to cycle Broadcast/Action/Tactical views. Click any teammate on the pitch or their minimap dot to control them directly.
- Desktop: X calls a nearby teammate to make a forward support run; T cycles Balanced, Attack, and Drop Back team tactics.
- Mobile: left joystick to move in the direction the stick is pushed; clustered on-screen action buttons include Header; use the HUD's Support and Tactic buttons; tap a teammate's minimap dot to select them. Hold SHOOT to charge and release it close to the ball. Control auto-switches to the closest available teammate as the ball moves.
- Use **Settings** from the main menu to select Low/Balanced/High rendering quality and mute or enable the generated stadium crowd ambience. Lower-quality settings reduce renderer resolution and shadow cost for slower devices.
- Your kickoffs and set pieces wait for the matching pass/shoot input and automatically restart after five seconds without input; AI restarts automatically. Corners cross into the box, throw-ins use an overhead launch, and goal kicks/free kicks/penalties restart play. Goals lead to a fixed-origin celebration, replay, and kickoff for the team that conceded.
- Penalty shootout: select it from the main menu or team screen. Aim with A/D and W/S, hold/release Space to shoot, and move the goalkeeper with A/D during opponent attempts. Shootouts use five kicks per side, mathematical early finishes, and sudden death.
- Team selection shows the starting seven, positions, and overall ratings. Yellow cards and dismissals appear in the scoreboard; reckless tackles can earn cautions or send-offs.

## Project structure

- `index.html` — game shell and HUD
- `src/styles.css` — responsive match HUD and touch-control styling
- `src/game.js` — Three.js scene, game loop, input wiring and system integration
- `src/systems/player-controls.js` — seven-player switching and selected-player labels
- `src/systems/crowd.js` — articulated crowd creation and supporter animation
- `src/systems/ball-physics.js` — ball drag and gravity
- `src/systems/ai.js` — opponent/teammate targeting helpers
- `src/systems/match-management.js` — match statistics, discipline decisions, and shootout rules
- `src/systems/camera.js` — match and celebration camera tracking
- `src/systems/match-management.js` — match clock and statistics setup
- `src/systems/celebrations.js` — goal celebration movement and poses
- `src/systems/stadium.js` — extra stadium structure details
- `src/systems/settings.js` — validated graphics preferences and device pixel-ratio budgets
- `test/` — fast gameplay-rule unit tests
- `tests/e2e/` — desktop/mobile browser acceptance tests

The live minimap is shown when the screen has room and is hidden on narrow portrait layouts. Crowd characters use instanced rendering to keep the animated stands lighter on mobile GPUs. This project is an offline single-player game; it does not implement online multiplayer or authoritative server simulation.

## Notes

- Each side is built as six outfield players plus one goalkeeper (seven total).
- Match setup removes the previous player groups from the scene before creating a new lineup, preventing duplicate models on rematches.
- SWITCH/TAB selects the closest available teammate other than the current player; direct pitch and minimap selection can choose any available player, including the goalkeeper.
- Automatic switching selects the nearest non-dismissed outfield player when that player is clearly closer to the ball; a brief lock preserves manual selections.
- Tactics change teammates' attacking and defensive shape. A support call assigns an available teammate to run into a forward passing lane.
- Outfield players use soft separation to avoid standing inside one another. Goalkeepers track the projected shot path and can dive to intercept it; a carried ball follows the controlled player through the goal mouth.
- Player characters, kits, stadium, supporters, and animations are generated in Three.js at runtime; teams and player likenesses are fictional, procedural assets—not photorealistic or licensed real-person models.
- Corners are awarded to the attacking side when the defending team last touched the ball; goal kicks go to the defending side when the attackers touched it last. Throw-ins, free kicks, match penalties, shootouts, cards, goal detection, and restart inputs are handled in the match loop.
- Goal celebrations are followed by an automatic replay and a deliberate kickoff wait.
- This is a single-player offline game. It does not include online multiplayer, accounts, cloud saves, or remote crash analytics; those features require an explicit product and hosting design.
