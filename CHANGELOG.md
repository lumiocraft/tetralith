# Changelog

## 1.0.3

- Fix: the idle game behind the menu kept running, so the TIME counter ticked up before you pressed Play and after about two minutes the backdrop topped out and the game-over screen appeared on top of the menu. The backdrop is now frozen while the menu is open.
- `app.js` cache version bumped to `?v=6`.

## 1.0.1

- Best scores now write to the `tetralith:best:<mode>` key. Reads still fall back to the pre-rename `lumio-blocks:best:<mode>` key, so an existing user's bests carry over.

- Canvas overlays are solid colours now: grid, block edge, ghost piece, line-clear flash and particles fade by mixing toward the board colour instead of using alpha. `docs/double.png` and `docs/gameplay.gif` regenerated from this build.

- Restyled to a warm charcoal board with one orange accent. Solid fills only: no gradients, no glows, no blur, no drop shadows.
- Blocks are flat fills with a 1px lighter edge instead of the old top-lit gradient bevel, and the unused glow code path (`shadowColor`/`shadowBlur`) is gone.
- Piece colours moved off cyan/purple onto warm, green and red tones; all three themes (Neon, Classic, Mono) are warm variants.
- `color-scheme` and `accent-color` set so native select, checkbox and range controls follow the dark theme.
- Menu overlay now covers the full board edge, so a sliver of the idle board no longer shows under it.
- `docs/` screenshots and the gameplay GIF regenerated from this build.
- No gameplay, engine or scoring changes.

## 1.0.0

- First release.
