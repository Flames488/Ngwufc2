# STRIKE 27 — Upgraded Football Game

A browser-based, single-player 7-a-side football game built with Three.js and browser ES modules. It includes two playable modes, tactical formations, support runs, player switching, player ratings, referee cards, touch controls, AI opponents, and an animated 3D stadium.

## Run locally

Because the game uses JavaScript modules, serve this folder over HTTP instead of opening `index.html` directly:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000> in Chrome, Edge, or Firefox. An internet connection is required for the Three.js CDN import.

## Controls

- Desktop: WASD move, Shift sprint, E pass, Q through ball, hold/release Space to shoot, H to jump and head an aerial ball, F skill, C slide tackle, SWITCH button or Tab to select the closest available teammate, and CAM to cycle Broadcast/Action/Tactical views. Click any teammate on the pitch or their minimap dot to control them directly.
- Desktop: X calls a nearby teammate to make a forward support run; T cycles Balanced, Attack, and Drop Back team tactics.
- Mobile: left joystick to move; clustered on-screen action buttons include Header; use the HUD's Support and Tactic buttons; tap a teammate's minimap dot to select them. Control auto-switches to the closest available teammate as the ball moves.
- Your kickoffs and set pieces wait for the matching pass/shoot input and automatically restart after five seconds without input; AI restarts automatically. Corners cross into the box, throw-ins use an overhead launch, and goal kicks/free kicks/penalties restart play. Goals lead to a fixed-origin celebration, replay, and kickoff for the team that conceded.
- Penalty shootout: select it from the main menu or team screen. Aim with A/D and W/S, hold/release Space to shoot, and move the goalkeeper with A/D during opponent attempts. Shootouts use five kicks per side, mathematical early finishes, and sudden death.
- Team selection shows the starting seven, positions, and overall ratings. Yellow cards and dismissals appear in the scoreboard; reckless tackles can earn cautions or send-offs.

## Project structure

- `index.html` — game shell and HUD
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

The live minimap is shown when the screen has room and is hidden on narrow portrait layouts. Crowd characters use instanced rendering to keep the animated stands lighter on mobile GPUs. This project is an offline single-player game; it does not implement online multiplayer or authoritative server simulation.

## Notes

- Each side is built as six outfield players plus one goalkeeper (seven total).
- Match setup removes the previous player groups from the scene before creating a new lineup, preventing duplicate models on rematches.
- SWITCH/TAB selects the closest available teammate other than the current player; direct pitch and minimap selection can choose any available player, including the goalkeeper.
- Automatic switching selects the nearest non-dismissed outfield player when that player is clearly closer to the ball; a brief lock preserves manual selections.
- Tactics change teammates' attacking and defensive shape. A support call assigns an available teammate to run into a forward passing lane.
- Outfield players use soft separation to avoid standing inside one another. Goalkeepers track the projected shot path and can dive to intercept it; a carried ball follows the controlled player through the goal mouth.
- Player characters, kits, stadium, supporters, and animations are generated in Three.js at runtime; the teams and player likenesses are fictional rather than licensed real-person models.
- Corners are awarded to the attacking side when the defending team last touched the ball; goal kicks go to the defending side when the attackers touched it last. Throw-ins, free kicks, match penalties, shootouts, cards, goal detection, and restart inputs are handled in the match loop.
- Goal celebrations are followed by an automatic replay and a deliberate kickoff wait.
- `npm test` runs focused Node tests for tactics, support runs, card escalation, and shootout rules.
