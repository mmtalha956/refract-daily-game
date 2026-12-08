# REFRACT — Daily Optical Ricochet Puzzle for Reddit

**REFRACT** is a bite-sized daily spatial puzzle built for **Reddit Interactive Posts (Devvit Web)**. Route a single kinetic signal pulse through every Emerald Crystal on a 6×6 optical board using as few mirrors as possible.

---

## How to Play

1. **Tap or click any empty tile** to cycle mirror placement: `/` → `\` → Clear *(Right-click removes a mirror immediately)*.
2. **Press Fire Pulse** (or hit `Space`) to shoot the signal beam from the Emitter.
3. **Hit every Emerald Crystal** in one continuous pulse to solve today's board. Beams pass straight through crystals.
4. **Beat or Match Par:** Every daily puzzle is verified with an exact mathematical **Par** (minimum mirrors required).
5. **Quantum Portals:** Select boards include paired portals (`◎`) that teleport the beam across the grid while preserving its direction.

---

## Reddit Community Features

- **Deterministic Daily Boards:** Every player worldwide gets the exact same verified board for a given UTC date (`#42` on Dec 8, 2026), scheduled automatically via Devvit Cron (`0 0 * * *`).
- **Spoiler-Free Thread Sharing:** Post your 6×6 emoji grid (`▶️ 🟧 🟩 ⬜ ⬛`) directly to the post comments without spoiling mirror orientations.
- **Community Echo Heatmap:** Toggle **Echo** to see an aggregate heatmap of where other Redditors placed mirrors on today's board.
- **Subreddit Solve Distribution & Leaderboard:** Compare your mirror count and shot accuracy against `r/GamesOnReddit`, earning streak-based flair (`Spark Initiate` → `Optics Specialist` → `Master Tactician` → `Grandmaster Prism`).
- **Community Puzzle Forge:** Design a 6×6 challenge board, verify its exact optimal Par with the built-in ray-guided BFS solver, and publish it for the subreddit.
- **7-Day Archive:** Replay the previous 7 daily puzzles anytime.

---

## Controls & Shortcuts

- `Left Click / Tap` — Place or rotate mirror (`/` → `\` → Empty)
- `Right Click` — Clear mirror
- `Space` — Fire Pulse
- `Z` — Undo last move
- `R` — Clear board

---

## Architecture

- **Client:** React 19, TypeScript, Vite, Tailwind CSS v4, Web Audio API procedural sound synthesizer.
- **Shared Engine (`src/shared/puzzleEngine.ts`):** Deterministic Mulberry32 daily generator, optical ray-tracer with loop detection, and ray-guided BFS solver that computes exact `optimalPar`.
- **Server:** Express API (`/api/init`, `/api/submit`, `/api/comment`, `/api/puzzle/custom`) + drop-in Devvit Web adapter in `/devvit/` (`devvit.json`, `devvit/server.ts`, `devvit/SUBMISSION_GUIDE.md`).
