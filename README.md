# Guptodhon — Hidden Treasure

A fully JavaScript, browser-playable side-scrolling action adventure. The current playable chapter is **Level 1: Patalpuri**. It includes the opening “Chiching Phank” scene, bees, underworld warriors, Khokkhos, spike pits, falling blocks, and three boss fights: the Demon, the Witch, and King Rammohan. Defeating the king awards the Golden Wand and completes this chapter; the Seven Seas and Mayapuri chapters are not included yet.

The game is a static site designed for **Cloudflare Pages**: gameplay runs entirely in each visitor's browser, with no login, account, database, server function, analytics, or external art/font/audio requests. Canvas-drawn environments/UI and three optimized local WebP character cutouts are bundled with the code. `npm run build` creates a deploy-ready `dist/` and enforces a 100 KB compressed initial-payload budget. Characters use shaded, articulated human proportions with animated gait and hit reactions. Gameplay runs at a fixed 60 Hz with acceleration, momentum, air control, variable-height jumps, coyote time, jump buffering, knockback, platforms, and AABB collision; the camera eases behind Arindam.

## Run the game

Requires Node.js 18 or newer. From the project folder:

```sh
npm start
```

Then open **http://localhost:4173**. On Windows, run the same command in PowerShell. The local server serves `dist/` after a build, otherwise the source files.

## Publish on Cloudflare Pages

### Connect this repository in the dashboard

1. In Cloudflare, create a **Pages** project and connect this Git repository.
2. Choose **None** as the framework preset and use the repository root as the project root.
3. Set the build command to `npm run build` and the build output directory to `dist`.
4. Leave environment variables empty and deploy. `wrangler.toml` already declares the Pages output directory.

### Deploy from a terminal

```sh
npm run deploy:pages
```

This builds `dist/` and invokes the **Pages-specific** Wrangler command. Do not use `npx wrangler deploy` for this project: that is the Workers deploy command and expects a Worker/static-assets configuration, not a Pages output directory. The generated site is static HTML, CSS, JavaScript, and WebP art; Pages does not run the Node preview server. `_headers` adds basic browser security headers. The build reports its compressed payload size and fails if the initial HTML/CSS/JS exceeds the 100 KB gzip budget. There are no third-party assets to download, no server-side compute per player, and no sign-in flow. A deployment cannot guarantee an exact download time for every connection, but the small payload is budgeted to load quickly even on slower networks.

## Controls

- **A / D** or **← / →** — move with momentum
- **Shift** — sprint
- **W** or **↑** — jump (tap for a short hop, hold for a higher jump)
- **Space** — sword attack
- **Z** — lightning after getting the Golden Wand (cooldown applies)
- **Enter** or click — begin / continue dialogue
- **R** — return to the title screen from Game Over or Level Complete
- **Escape** — browser convention; close the tab to leave

Touch controls appear on mobile: left, right, jump, sprint, sword, and lightning.

## Project structure

- `index.html` — browser entry, canvas, touch controls, and game shell.
- `style.css` — responsive page and game-frame styling.
- `src/game.js` — game logic, physics, and rendering, including `Game`, `Player`, `Enemy`, `Bee`, `Warrior`, `Khokkhos`, `Boss`, and `Projectile` classes.
- `assets/characters/*.webp` — optimized local character art for Arindam, the Demon, and the Witch; loaded from the same Pages origin.
- `build.mjs` — copies the static site to `dist/` and checks the compressed initial-payload budget.
- `wrangler.toml` — Cloudflare Pages project/output configuration.
- `_headers` — cache/security response headers for Pages.
- `server.mjs` — zero-dependency local preview server bound to `0.0.0.0`; not used by Pages.
- `package.json` — build and preview scripts; no npm packages are required.
