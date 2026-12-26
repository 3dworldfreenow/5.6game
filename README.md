# Dino Jungle

An endless runner built with [Phaser 3](https://phaser.io). There is no build step.

Open `index.html` in a browser. Phaser and the fonts load from a CDN, so you need an internet connection.

| Action | Keyboard | Touch |
|---|---|---|
| Jump (hold to go higher) | Space, ↑ or W | Tap, or the Jump button |
| Duck (falls faster in the air) | ↓ or S | Duck button |
| Pause / mute | P / M | Buttons at the top |

Ten eggs start a rampage: for 6 seconds you smash through obstacles (25 points each).

- `game.js`: rules, controls and sound. Speed, gravity and obstacles (`KINDS`) are near the top.
- `art.js`: all the artwork, drawn in code.
