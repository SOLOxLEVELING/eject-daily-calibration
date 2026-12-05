# AGENTS.md — EJECT // Daily Calibration (Devvit Web)

You are porting and transforming **EJECT: Settings Are the Dungeon** from `/Users/adnan/Developer/Hack/Projects/eject` (READ-ONLY) into **EJECT // Daily Calibration**, a Reddit-native daily puzzle game built on **Devvit Web** for **Reddit Game of the Day 2026**.

## Autonomy & Safety Protocol

- **Autonomous Overnight Mode:** Work continuously through all assigned phases without stopping to ask for confirmation. Make pragmatic engineering decisions and log them in `MORNING_REPORT.md`.
- **Source Protection:** NEVER modify, delete, or commit anything inside `/Users/adnan/Developer/Hack/Projects/eject`.
- **No Interactive/Deploy Commands:** NEVER run `devvit login`, `devvit playtest`, `devvit upload`, or `git push`.
- **Clean Checkpoints:** Commit locally on your feature branch after each completed phase. Never leave a broken build.

## Architecture & Devvit Web Rules

- **Stack:** React 19 + TypeScript + Vite + plain CSS + local SVG + optional Web Audio API. Do NOT add game engines, routers, or heavy UI component libraries.
- **Devvit Layout:** Keep game UI in `src/client/`, Node/Hono/Express API routes in `src/server/` (prefixed with `/api/`), and shared deterministic puzzle logic in `src/shared/`.
- **Persistence:** Replace all `localStorage` usage with `@devvit/server` Redis via `/api/*` endpoints (for daily state, streaks, and community completion counts).
- **Zero External Client Requests:** Devvit's CSP blocks external URLs. All assets, SVGs, and system fonts must be 100% local.
- **Settings Scope:** Settings affect **only the in-game world**, never OS or browser settings.

## Experience & Gameplay Contract

- **Daily Hero Experience:** Launch directly into today's deterministic **Daily Calibration** (seeded by UTC `YYYY-MM-DD`, 1–3 minutes to solve).
- **Core Mechanics:** Preserve EJECT's signature settings mechanics (Brightness, Audio/Mute resonance, Keybind authorization, Window Mode aperture, Cross-Talk relay).
- **Mobile + Desktop Webview:** The entire game (grid, Patch Deck, touch D-pad, Interact button) must fit inside both desktop and 390px mobile Reddit webviews with **zero scrolling** (`100dvh`, `overflow: hidden`). Every puzzle must be 100% solvable via touch without a physical keyboard.
- **Accessibility & Focus:** Keep essential walls, props, and text legible at minimum in-game brightness. Respect `prefers-reduced-motion`, gate Web Audio behind a user gesture, and block world movement when Settings or Patch Deck controls have focus.
- **Zero Softlocks:** Every generated daily seed must be verified solvable via Vitest; settings changes must never trap OP-01 in an unwinnable state.

## Aesthetic Rules (Preserved from EJECT V2)

- Keep EJECT's **restrained industrial palette** (charcoal, warm off-white, dusty sage, warning orange) with layered scene composition and unmistakable silhouettes.
- **No generic AI styling:** No decorative gradients, glassmorphism, stock imagery, fake cyberpunk clutter, or in-game emoji iconography.
- Give diegetic clues, not literal walkthroughs or hard-coded numeric solutions in the HUD.

## Release Target

- **Hackathon Deadline:** December 8, 2026, 6:00 PM PST (December 9, 7:30 AM IST).
- A clean, playable, build-passing Daily Calibration loop with Redis streaks is always better than half-finished extra features.
