# Tetralith

Falling-block puzzle with the modern guideline rules, in one small browser page. No install, no ads, no account, no dependencies.

**Play:** https://lumiocraft.github.io/tetralith/

![Tetralith gameplay](docs/gameplay.gif)

| Menu | A double clear |
|---|---|
| ![Menu](docs/menu.png) | ![Double](docs/double.png) |

![Desktop play: pieces stacked, hold used, next queue of five](docs/play-desktop.png)

The GIF and screenshots are real captures of the game in headless Chrome, played by a small bot that sends real key presses (arrows, space) to the page.

## Start here

1. Open https://lumiocraft.github.io/tetralith/ in any browser. Nothing to install, no account.
2. Pick Marathon, Sprint or Ultra, then play with the arrow keys to move and rotate and Space to drop.
3. Your best Sprint time and Ultra score stay in this browser.

On a phone the touch buttons do the same thing. Key bindings are fixed (arrows, Z, X, C, Space, P).

## What makes it feel right

- **Guideline rules:** SRS rotation with full wall-kick tables, 7-bag randomizer, hold, five-piece next queue, ghost piece
- **Lock delay:** 500 ms with up to 15 move/rotate resets, so you can slide pieces under overhangs
- **Scoring:** singles to tetrises, T-spins and T-spin minis (3-corner rule), back-to-back bonus at 1.5x, combos, soft and hard drop points, level speed curve from the guideline formula
- **Modes:** Marathon (endless), Sprint (40 lines, best time saved), Ultra (2 minutes, best score saved)
- **Handling:** DAS 140 ms, ARR 28 ms, soft drop at roughly 36x speed, touch buttons and a compact HUD (score, hold, next, pause) on phones
- **Polish:** three themes (Neon, Classic, Mono), synthesized sound effects (no audio files), line-clear flash and particles, screen shake, auto-pause when the tab loses focus, `prefers-reduced-motion` respected

## Colours

The board is warm charcoal with one orange accent: solid fills only, no gradients, no glows, no blur. The seven piece colours stay distinguishable by using warm, green and red tones instead of the usual cyan/purple set, and the three themes (Neon, Classic, Mono) are warm variants of each other. Native controls follow the dark theme through `color-scheme` and `accent-color`.

## Why

[react-tetris](https://github.com/chvin/react-tetris) (8.7k stars) made a browser falling-block game popular. Tetralith takes the same idea to the current guideline: proper kicks, T-spins, lock delay and hold, plus modes with saved bests. The game logic is a separate pure module with tests, so you can reuse it or write a bot.

## Run locally

```bash
git clone https://github.com/lumiocraft/tetralith
cd tetralith
python3 -m http.server 8000
# open http://localhost:8000
```

Open it through a local server as shown. Opening `index.html` straight from disk (file://) does not work, because browsers block ES modules there and Play does nothing.

Add `?seed=123` to start a deterministic game, or `?seed=123&mode=sprint`.

## Use the engine

`src/engine.js` has no DOM code. It is driven by `step(ms)` and input methods, and is fully deterministic for a given seed.

```js
import { Game } from './src/engine.js';
const g = new Game({ seed: 1, mode: 'sprint' });
g.rotate(1); g.move(-3); g.hardDrop();
console.log(g.score, g.lines, g.next, g.lastClear);
```

## Tests

```bash
npm test
```

23 tests: rotation states, kick tables (including the y-axis flip), 7-bag fairness, seed determinism, wall collisions, wall kicks, hard drop scoring, line clears, tetris and back-to-back scoring, hold rule, T-spin and mini detection, lock delay and the 15-reset limit, gravity curve, level ups, Sprint and Ultra endings, game over, pause. CI runs them on every push.

## Known limits

- No online play or replays yet.
- Key bindings are fixed (arrows, Z, X, C, Space, P).
- 180-degree rotation is not implemented.

## License

MIT

---

Made by Lumiocraft - https://github.com/lumiocraft
