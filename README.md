# Guptodhon — Hidden Treasure

A complete, browser-playable side-scrolling action adventure, built as a static site for
**Cloudflare Pages**. No accounts, servers, databases, analytics, external fonts, or
third-party art requests: the whole chapter runs in the visitor's browser from static files.

The playable chapter is **Chapter 01 — Patalpuri**: an underground descent through four
distinct zones, three boss fights, falling-block traps, spike pits, chasms, checkpoints and
a final Golden Wand that ends the chapter. Chapters 02 (Seven Seas) and 03 (Mayapuri) are
teased on the title screen but not yet playable.

---

## Quick start

Requires Node.js 18+ (no npm install needed to play).

```sh
npm start          # builds dist/ and serves it at http://localhost:4173
```

Then open <http://localhost:4173>.

```sh
npm test           # headless playthrough test (finishes the chapter in simulation)
npm run build      # build dist/ + verify payload budget and module graph
```

---

## Deploy to Cloudflare Pages

### Option A — Wrangler CLI (one command)

```sh
npm install        # installs wrangler (the only dev dependency)
npm run deploy     # runs the build, then `wrangler pages deploy dist`
```

The first run prompts you to log in to Cloudflare. The project name is declared in
`wrangler.toml` (`guptodhon-hidden-treasure`), and `wrangler.toml` also sets
`pages_build_output_dir = "./dist"`.

### Option B — Connect the Git repository (dashboard)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick this repository.
3. Framework preset: **None**.
4. Build command: `npm run build`.
5. Build output directory: `dist`.
6. Deploy. Environment variables are not required.

### What gets deployed

`npm run build` produces a self-contained `dist/`:

```
index.html 404.html robots.txt _headers style.css
src/*.js                    ES modules (game, level, entities, art, audio)
assets/characters/*.webp    three local character cutouts
```

The build also:

- fails if the gzipped initial payload exceeds **100 KB** (currently ~77 KB),
- fails if any ES-module import points at a file that was not shipped,
- prints the full list of shipped files so deploy logs are auditable.

`_headers` adds security headers and cache policy; `wrangler.toml` pins the compatibility
date. Pages does **not** run `server.mjs` — that file exists only for local preview.

> Note: use `wrangler pages deploy`, not `wrangler deploy`. The latter is the Workers
> command and expects a Worker/static-assets config, not a Pages output directory.

---

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | **A / D** or **← / →** | ◀ ▶ |
| Sprint | **Shift** | » |
| Jump (hold for height) | **W** or **↑** | ↑ |
| Sword combo (3-hit) | **Space** or **J** | ⚔ |
| Lightning (needs the Wand) | **Z** or **K** | ϟ |
| Continue / confirm | **Enter** or tap | tap |
| Pause | **Esc** or **P** | ❚❚ |
| Mute | **M** | ♪ toolbar button |
| Back to title | **R** | — |

Mobile layouts get on-screen controls automatically; the canvas letterboxes to 16:9.

---

## Gameplay

- **Fixed 60 Hz simulation** with acceleration, momentum, air control, variable-height
  jumps, coyote time and jump buffering.
- **One-way floating slabs**, so overhead ledges never block the walkway.
- **Three-hit sword combo** with a finisher that also knocks enemies back and shakes the
  camera.
- **Enemies with real AI**: hive bees swoop at chest height, armoured warriors lunge,
  khokkhos charge. They leash to their own stretch of the level instead of following you
  across the map.
- **Three bosses** with wind-up telegraphs, rage phases under 50% health, and distinct
  patterns (demon bruiser, witch zoner, king hybrid). Arena gates seal during the fight.
- **Checkpoints (lanterns)** heal you and save progress to `localStorage`; the end screen
  resumes from the last lantern. Clearing the chapter clears the save.
- **Traps with matching hitboxes**: falling stone blocks warn, drop and reset on a cycle;
  spike pits and bottomless chasms cost health and restore you to safe ground.
- **Synthesized audio**: an ambient dungeon loop plus hit/hurt/pickup/boss cues generated
  with the Web Audio API. No audio files are shipped, and audio stays muted until the
  first user gesture (browser autoplay rules).

---

## Project structure

```
index.html            Browser shell: canvas, touch controls, toolbar
style.css             Responsive frame, HUD chrome, mobile touch layout
build.mjs             Static build + payload budget + import-integrity check
server.mjs            Zero-dependency local preview server (not used by Pages)
wrangler.toml         Cloudflare Pages project/output configuration
_headers              Pages response headers
tests/smoke.mjs       Headless full-chapter playthrough test
src/
  main.js             Canvas boot, input mapping, fixed-timestep loop
  game.js             Game states, combat, bosses, traps, checkpoints, render order
  entities.js         Player, enemies, bosses, projectiles, pickups
  level.js            Patalpuri layout: zones, platforms, spikes, gaps, waves, bosses
  config.js           Tuning constants, math helpers, formatting
  audio.js            Web Audio synth music + SFX
  fx.js               Particle system
  art/
    characters.js     Hand-drawn humanoids/fighters + optional WebP cutouts
    scenery.js        Parallax backgrounds, tiles, props, traps, effects
    hud.js            HUD, menu, dialogue, pause, end screens
assets/characters/    Arindam, Demon and Witch cutouts (local WebP)
```

The game degrades gracefully: if a WebP cutout cannot load, a fully vector-drawn character
is used instead, so nothing ships as a blank sprite.

---

## Story

Princess Mayabati was carried off by the Maya Pori fairies. Only the Golden Wand — buried
with **King Rammohan** in the underworld of **Patalpuri** — can open the road to Mayapuri.
Prince **Arindam** descends through the Sunken Gate, the Royal Palace, the Trap Hall and
Rammohan's Keep to take it back.

## License

No license file is included in this repository. Treat the code and art as all rights
reserved until one is added.
