# Phase 1 asset record

## Integrated footballer

- Source: https://vinish.dev/free-3d-models/athletes (Footballer)
- Direct file: https://vinish-models.pages.dev/athletes/footballer.glb
- Licence: CC BY 4.0, commercial use permitted with attribution. Credit: “Footballer” by vinish.dev, https://vinish.dev/free-3d-models/, CC BY 4.0. Recoloured for STRIKE 27.
- File: `public/assets/players/footballer.glb`, 722,080 bytes, 13,880 triangles, 17 bones.
- Included clips: Idle, Walk, Run. No football-specific pass, shot, tackle, goalkeeper, header or celebration clips.

## Supplied archives inspected

- `Universal Base Characters[Standard].zip`: Quaternius CC0 1.0. Male and female superhero models in glTF and FBX, with PBR textures, hair variants and 67-node skeletons. Male: about 14,318 triangles; female: about 15,060. Neither includes a football kit. The footballer above is a better game-ready match player.
- `Universal Animation Library[Standard].zip`: Quaternius CC0 1.0. 43 clips in GLB/FBX; both root-motion and in-place variants. The in-place file includes Idle, Walk, Jog, Sprint, Jump, Roll and Dance. It has no football-specific kick, pass, tackle or save. Its larger skeleton differs from the footballer's 17-bone rig; clips require retargeting and visual validation before use. No archive content was imported.

## Incoming football animations

The user supplied Mixamo FBX clips in `public/assets/players/incoming/`. `scripts/retarget-mixamo.mjs` bakes selected pass, shot, tackle, header, dribble, dive, catch and celebration clips onto the footballer's 17-bone rig at 20 fps. It removes position tracks so the game simulation remains in charge of movement. The generated `public/assets/players/football-actions.json` is loaded with the model. The original FBX files remain unmodified and are excluded from the commit.

Mixamo's official FAQ permits commercial game use, with restrictions on distributing raw character and animation files: https://www.mixamo.com/ and https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400 .

Animation contact timing is approximate. Falling, recovery, goalkeeper side steps and distinct goal celebrations remain to be integrated and visually validated.

## Performance check

`node tests/e2e/visual-audit.mjs` runs Chrome at 1280×800 and emulated 844×390 landscape, captures screenshots, and reports 120-frame averages plus Three.js render statistics. Blocking the model request gives a procedural comparison in the same build. On this host, a representative balanced run was 36.5 ms/frame procedural versus 42.6 ms/frame with four visible rigged players. Earlier unshared-rig runs ranged around 49–89 ms/frame. Sharing one skeleton across nine mesh parts cut GPU texture allocations from 162 to about 15–26 and shared team materials cut player scene material instances from 434 to 200. Headless Chrome timings vary and are not physical phone measurements; no 30/60 FPS mobile claim is made.
