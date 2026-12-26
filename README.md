# Dino World

**Play it: <https://3dworldfreenow.github.io/5.6game/>**

A 3D prehistoric island you can explore in the browser, built with [Three.js](https://threejs.org). Choose one of eight animals, meet the herds and find 12 golden eggs. All models, plants, terrain and sounds are made in code.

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
| Move | WASD or arrow keys | Left stick |
| Run | Shift | Push the stick all the way |
| Jump, or fly up as Pteranodon | Space | Jump / Fly up button |
| Dive as Pteranodon | C | - |
| Roar | R | Roar button |
| Look around, zoom | Drag, scroll | Drag, pinch |
| Change time of day | T | Time button |
| Menu | P or Esc | Menu button |

## Files

- `src/main.js`: controls, herds (`HERDS`), eggs, camera, menus
- `src/dinos.js`: animal shapes, colours, speeds (`SPECIES`) and animation
- `src/terrain.js`: island shape, sea and lava
- `src/plants.js`: trees, ferns, grass and rocks (`KINDS`)
- `src/sky.js`, `src/sound.js`: day and night, volcano smoke, sound
- `lib/`: Three.js r180 (MIT licence)
- `runner/`: Dino Jungle, the earlier 2D runner game
