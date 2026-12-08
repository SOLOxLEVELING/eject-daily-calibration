# EJECT // Daily Calibration

> **Settings are the dungeon.** A deterministic daily puzzle game built on **Devvit Web** for Reddit's Game of the Day Hackathon 2026 — ported and evolved from our original 6-chamber puzzle game *EJECT: The Last Player*.

## What It Is

OP-01 is trapped inside a calibration containment loop where the **in-game Settings menu and Patch Deck are the physical rules of the room**:

- **Brightness** reveals faint optical receivers—and awakens light-sensitive **Watcher** beams (`dim below threshold` to slip past).
- **Volume & Mute** tunes acoustic resonators inside a narrow target dB band—and seals or retracts **Silent Crossing** shutters (`mute` to pass).
- **Interact Keybind (`E` / `F` / `K`)** authorizes key-locked relay terminals—pressing the wrong key is rejected in real time.
- **Window Mode (`Framed` / `Borderless`)** retracts the in-game **Containment Shutter** without modifying your actual browser or OS settings.
- **Cross-Talk & Finale Lock:** West nodes feed East relays along floor cables, and **Sector 03/03** ends in a live **Finale Gate** requiring Brightness, Audio Band, and Keybind to be aligned simultaneously.

## Modes Included

1. **Daily Calibration (Hero Mode — 3 Sectors per UTC Day)**
   - Seeded deterministically from the UTC date (`YYYY-MM-DD`) so every player on Reddit solves the exact same 3-sector gauntlet each day:
     - **Sector 01/03:** Optical / Audio / Controls calibration + Watcher or Silent Crossing
     - **Sector 02/03:** Opposite barrier + Cross-Talk relay
     - **Sector 03/03:** Borderless Frame aperture + **System Exit Finale Gate**
   - Tracks personal **UTC streaks**, **best daily time**, and **community escape counts** in Redis.
   - **Reddit-Compliant Sharing:** **Post to Thread** creates one pinned app results comment per post and posts player calibration cards as replies to keep the thread clean.
2. **Practice Runs**
   - Jump into additional deterministic practice seeds anytime after or before clearing today's daily run.
3. **Original Story Mode (6 Chambers + Cutscenes)**
   - Access the complete original *EJECT* campaign—including the bedroom CRT title screen, opening sequence, all 6 handcrafted chambers, and dawn ending—via the **Story** button in the HUD, Settings, or Completion screen.

## How to Play

- **Move:** `WASD` / Arrow keys on desktop, or the on-screen **D-pad** on mobile/touch.
- **Interact:** Press your currently bound Interact key (`E`, `F`, or `K`) or tap **Interact** when adjacent to a machine.
- **Modify World Rules:** Use the live **Patch Deck** controls at the bottom/right or press `Esc` (or tap **Settings**) to open the full diegetic calibration overlay.
- **Goal:** Route the West node → cross the barrier → power the East node → align the Sector 03 Finale Gate → step onto the Exit.

## Architecture (Devvit Web)

- `src/shared/dailyGenerator.ts` & `src/shared/dailyEngine.ts` — Pure deterministic 3-sector UTC puzzle generator and reducer with 90-day BFS reachability & zero-softlock guarantees.
- `src/server/routes/api.ts` & `src/server/core/dailyStats.ts` — Hono endpoints (`/api/daily/state`, `/api/daily/complete`, `/api/daily/share`) backed by `@devvit/web/server` Redis and pinned-thread comment replies.
- `src/client/` — React 19 + TypeScript + plain CSS + local SVG + procedural Web Audio API (zero external requests, zero-scroll `100dvh` desktop & mobile webviews).

## Development & Testing

```bash
npm install
npm run test:types   # TypeScript project build check
npm run lint         # ESLint across src/
npm test -- --run    # Vitest unit & 90-day solvability suite
npm run build        # Vite client + server production bundle
npm run dev          # Live Devvit playtest
npm run deploy       # Upload private app version to Reddit
```
