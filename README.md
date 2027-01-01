# Dino World

**Play it: <https://3dworldfreenow.github.io/5.6game/>**

A living prehistoric island in the browser, built with [Three.js](https://threejs.org). There are no goals: roam as one of eight animals or an armed explorer, or just watch. All models, plants, terrain and sounds are made in code.

## How the island lives

- **Plants:** ferns spread by Conway's Game of Life, grass regrows by logistic growth, and trees grow, fall and are replaced by seedlings.
- **Animals:** they get hungry, thirsty, sleepy and old. They herd, hunt in packs, flee, nest and raise young.
- **Balance:** nothing sets the populations. Hunters and prey rise and fall together, and newcomers arrive when a species is almost gone.
- **Weather:** rain makes plants grow faster.

The world starts fresh each time the page loads.

## Hosting

`.github/workflows/pages.yml` publishes the game to GitHub Pages (Settings → Pages → Source: GitHub Actions). Every push updates the live game after a minute or two.

## Run it on your computer

Browsers block 3D modules in files opened directly, so start a small web server in this folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or arrow keys | Wheel |
| Run | Shift | Push the wheel to its edge |
| Jump, or fly up as Pteranodon | Space | Tap |
| Dive as Pteranodon | C | - |
| Attack, or shoot as the explorer | Double click or G | Double tap |
| Eat, drink, fish | E (hold) | Stand still beside it |
| Make a nest, when well fed | N | Menu |
| Watch another animal | F | Menu |
| Field journal | J | Menu |
| World speed 1×, 4×, 12× | Speed button | Menu |
| Roar | R | Double tap with nothing in reach |
| Camera angle: behind, close, far, eyes, side, front, top | V, or Camera button | Camera button |
| Look around, zoom | Drag, scroll | Drag, pinch |
| Change time of day | T | Menu |
| Menu | P or Esc | Menu button |

## Files

- `src/life.js`: the ecosystem. Lifespans, limits and strength are in `NEEDS`, starting numbers in `START`
- `src/people.js`: the explorer, the camp crew and their guns
- `src/abc.js`: Pip's ABC, a touch game for small children; `src/words.js` its words, `src/toys.js` its 3D toys, signs and basket (simple toys for a slow network), `src/real.js` the real-looking things (models in `real/`, makers in `real/CREDITS.md`), `src/trace.js` the sand tray for writing letters. One letter goes: see and touch, hear the name and the sound, write it in the sand, find it again later. Letters that are not sure yet come back sooner. `node voice/new.mjs` lists the lines without a recording
- `src/park.js`: the Atom Park, where all atoms and the things they make stand on the island and grow as you come near, and where the gun knocks out electrons, protons and neutrons (ions, new elements, decay, fission); `src/lab.js` their models, and the lab to mix atoms; `src/atoms.js` its science data, written and checked by `tools/atoms.py`
- `src/powers.js`: the Atom Powers, short film-like scenes (shrink to the quarks, a dinosaur into atoms and back, lead to gold, make from air, stop time, a star, a black hole that bends light, antimatter, the size of the universe, the Big Bang, the meteor, lightning, northern lights, diamond rain, tunnelling, copies)
- `src/names.js`: the child's name in the ABC game, typed at the start or given by a personal link; it stays on that phone
- `voice/`: put recorded voice files here, see `voice/SCRIPT.md`; without them the browser's own voice speaks
- `src/script.js`: the film, shot by shot: cast, camera, words and music
- `src/story.js`: plays the film; `src/score.js`: its music
- `src/journal.js`: the field journal
- `src/main.js`: controls, the player, camera, menus
- `src/dinos.js`: animal shapes, colours, speeds (`SPECIES`) and animation
- `src/terrain.js`: island shape, sea and lava
- `src/plants.js`: trees, ferns, grass and rocks (`KINDS`)
- `src/look.js`: the movie look, ten effects with switches (menu → Graphics): displacement map (`makeCliff` in `src/terrain.js`), clearcoat, ambient occlusion, HDRI sky, wet ground, planar reflection, particles (`src/spray.js`), volumetric fog, depth of field, colour grading. "Fast" skips all of it. `src/tour.js` shows them one by one. Sky and rock pictures are in `look/` (see `look/CREDITS.md`)
- `src/sky.js`, `src/sound.js`: day and night, volcano smoke, sound
- `lib/`: Three.js r180 (MIT licence)
- `mobile/`: Dino World 2D, a side-view version for phones. Linked from the 3D menu
- `runner/`: Dino Jungle, the earlier 2D runner game
