# Tro Tàn

Tro Tàn (working title) is a top-down Gothic action RPG that runs in a web browser. The entire game interface is in Vietnamese.

Choose one of six classes and fight through five zones, each with its own boss. Build your character with 180 skills, 24 support gems, 16 unique items, and **Vòng Tàn**, a passive skill tree with 253 nodes. The game offers four difficulty levels.

[Gameplay video](docs/screenshots/doan-choi.mp4) · [Screenshots](docs/screenshots)

## Run locally

You'll need Node.js, npm, and a browser with WebGL 2 support. The game has been tested in Google Chrome.

```bash
npm install
npm run dev
```

Open the URL Vite prints in the terminal, usually `http://localhost:5173`. The game saves your progress automatically in `localStorage`. Return to the same URL in the same browser profile to resume your game.

To preview the production build, run `npm run build` followed by `npm run preview`.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Mouse | Aim |
| Left click, right click, Q, E, R, F | Use the six equipped skills |
| Shift or middle click | Dodge |
| 1 / 2 | Use a health / mana flask |
| Space | Interact or revive after death |
| I or C | Open inventory |
| K | Open skills |
| T | Open the passive skill tree (Vòng Tàn) |
| M or Tab | Open the world map |
| Esc | Close the current panel or open settings |
| Mouse wheel | Zoom in or out |

## Testing

### Type checks and simulation

```bash
npm run typecheck
npm test
node tools/bot.ts 0 1 5
```

The tests cover damage, items, passive skills, saving and loading, and all 180 skills. The bot runs the simulation without graphics. Its first three arguments are the class index, difficulty index, and number of zones.

### Browser tests

The browser tools use Playwright with Google Chrome. To test the production build with keyboard and mouse input, run the following commands.

```bash
npm run build
npm run e2e
```

By default, the end-to-end test plays one zone. To play all five, use `npm run e2e -- 5 0 0`. The arguments are the number of zones, class index, and difficulty index, in that order.

For the checks below, start Vite with `npm run dev -- --port 5199` and run the commands in a second terminal.

```bash
# Exercise every skill for classes 0 and 1 in zone 1 and capture screenshots
node tools/skills.mjs /tmp/skills 0,1 1

# Check encounters, revival, passive branch links (Kết Tàn), loot filters, and audio
node tools/parts.mjs

# Measure frame rate with 40 enemies at 1920×1080 for 10 seconds
mkdir -p /tmp/ref
node tools/fps.mjs 40 1920 1080 10
```

Use `tools/film.mjs` to record a bot playing in the browser or take screenshots. Use `tools/seq.mjs` to capture a single attack frame by frame.

## Project structure

| Path | Contents |
| --- | --- |
| `src/data/` | Class, skill, gem, item, enemy, zone, and passive tree definitions |
| `src/sim/` | Game rules and simulation in TypeScript |
| `src/view/` | Three.js terrain, characters, effects, camera, and post-processing |
| `src/ui/` | HTML and CSS interface |
| `src/audio.ts` | Procedurally generated sound effects and music |
| `tools/` | Asset processing, bots, gameplay capture, and performance tests |
| `docs/` | [Art direction](docs/ART-DIRECTION.md), [asset sources](docs/ASSETS.md), and screenshots |

## Design decisions

- **Rendering.** Three.js gives the game direct control over shaders for weapon trails, attack warnings, and drifting ash while keeping the initial download small.
- **Simulation.** The game rules run independently in Node.js, so tests can exercise all 180 skills and simulate entire runs without rendering a frame. The renderer reads the game state and responds to events.
- **Skills.** Each skill combines actions such as swings, explosions, projectiles, dashes, and summons. Support gems modify those actions, changing how a skill plays.
- **Combat timing.** Animations speed up or slow down around the moment of impact so damage, sound, sparks, and camera shake land together.
- **Crowds.** Enemies share a texture that stores their bone transforms. This lets the renderer draw groups of enemies with fewer draw calls.
- **Interface.** HTML and bundled fonts keep Vietnamese diacritics sharp and text consistent across devices.

## Rebuild assets

The repository includes the assets needed to play. Rebuilding them is optional and requires the original models, which are stored separately. See [Asset sources](docs/ASSETS.md) for details.

The character build script expects Blender at `/Applications/Blender.app/Contents/MacOS/Blender` on macOS. Set `RAW` to the directory containing the source models. It defaults to `/tmp/dl/raw`. The prop builder reads from `/tmp/dl/raw` and `/tmp/dl/ph` directly.

```bash
npm run assets:models
HI=1 npm run assets:models  # High-resolution models for character selection
node tools/build-props.mjs
```
