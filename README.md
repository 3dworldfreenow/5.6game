# Dino World

**Play it: <https://3dworldfreenow.github.io/5.6game/>**

A living prehistoric island in the browser, built with [Three.js](https://threejs.org). There are no goals: roam as one of eight animals, or just watch. All models, plants, terrain and sounds are made in code.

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
| Move | WASD or arrow keys | Left stick |
| Run | Shift | Push the stick all the way |
| Jump, or fly up as Pteranodon | Space | Jump / Fly up button |
| Dive as Pteranodon | C | - |
| Eat, drink, bite, fish | E (hold) | Eat / Drink button |
| Make a nest, when well fed | N | Nest button |
| Watch another animal | F | Watch button |
| Field journal | J | Journal button |
| World speed 1×, 4×, 12× | Speed button | Speed button |
| Roar | R | Roar button |
| Look around, zoom | Drag, scroll | Drag, pinch |
| Change time of day | T | Time button |
| Menu | P or Esc | Menu button |

## Files

- `src/life.js`: the ecosystem. Lifespans, limits and strength are in `NEEDS`, starting numbers in `START`
- `src/journal.js`: the field journal
- `src/main.js`: controls, the player, camera, menus
- `src/dinos.js`: animal shapes, colours, speeds (`SPECIES`) and animation
- `src/terrain.js`: island shape, sea and lava
- `src/plants.js`: trees, ferns, grass and rocks (`KINDS`)
- `src/sky.js`, `src/sound.js`: day and night, volcano smoke, sound
- `lib/`: Three.js r180 (MIT licence)
- `runner/`: Dino Jungle, the earlier 2D runner game
