# Darts App — Design (v1)

## Intent
Konsti wants to track his darts progress over time: Around the Clock (how many darts to go 1→20) and X01 games (301/401/501/…) with real throwing stats. It has to launch full screen from his phone's home screen and be easy to update.

**Target device:** Android phone, Chrome (install prompt, standalone display). iOS not a v1 test target.

## Goals (v1)
- Installable web app (PWA): home-screen icon, full screen, no browser bar
- **Around the Clock** training: count darts per target 1→20, track total darts per session over time
- **X01** (301, 401, 501, 701, custom start), single player and multiplayer on **one phone, passed around**
- **Per-dart input** (segment + multiplier, e.g. T20, D16, S5, 25, Bull, Miss)
- Data stored in a server DB from v1 on, viewable trends over time
- Stats per player

## Non-goals (v1)
- Players on their own phones / user accounts per player (possible later extension)
- Camera dart detection (v2/v3)
- Cricket or other game modes
- Online play

## Anti-goals
- Entering throws must be fast enough to do between visits at the board. If tapping is slow, the app fails even if stats are great.
- Losing a game's data because of a bad connection or app reload.

## Approaches considered (hosting)
| Option | Trade-off | Decision |
|---|---|---|
| Claude artifact | Easiest to update, but can't launch full screen from phone home screen | Rejected |
| Native APK | Real app, but build/install friction for every update | Rejected |
| Laptop-hosted | Laptop must be on, same Wi-Fi, no proper HTTPS → no PWA install | Rejected |
| Hetzner VPS (+ Coolify) | Full control, but ops/maintenance | Later option |
| Vercel + Supabase | Comfortable Postgres + auth, but free Supabase projects pause when idle | Rejected |
| **Cloudflare Pages + D1** | Free, no idle pausing, one provider, deploy on push; we write a few API endpoints ourselves | **Chosen** |

Repo: public on GitHub (`darts-app`), connected to Cloudflare Pages for auto-deploy on push.

## Architecture (my calls, Konsti can veto)
- **Frontend:** Vite + React + TypeScript, PWA via `vite-plugin-pwa` (manifest, icons, offline app shell). Charts: Chart.js.
- **Backend:** Cloudflare Pages Functions (`/functions/api/*`) + **D1** (SQLite).
- **Login:** single owner password, stored as a Cloudflare secret; successful login sets a long-lived HttpOnly session cookie (signed). All `/api/*` routes require it. Reason: the URL is public; anyone could otherwise write into the DB. Alternative considered: Cloudflare Access (no auth code, but quirky with installed PWAs) — rejected for v1.
- **Resilience:** the game in progress lives in `localStorage` (survives reload/app switch). Finished games go into a local outbox and are synced to the API, retried until confirmed. So a bad connection never loses a game; the app shell works offline, stats need a connection.

- **Unfinished games** (quit mid-match): saved with `status = 'abandoned'`. Their darts count in per-dart stats (averages, segment distribution); they don't count for wins, legs, checkouts or personal bests.
- **Corrections:** within a game, undo. A finished game can be **deleted** (e.g. test game, wrong entry); no editing of finished games in v1.
- IDs are generated on the client (UUIDs) so games can start offline.

## Game rules (my calls)
**Around the Clock**
- Targets 1→20 in order; any hit on the number (single/double/triple) counts. Bull at the end: off by default, toggle in setup.
- Solo or **multiplayer** (1–6 players, Konsti's decision): turns of 3 darts, then pass the phone; "whose turn" indicator. First player to complete all targets wins; the round is finished so everyone gets the same number of turns (ties possible).
- Input: big **Hit / Miss** buttons (faster than picking segments), plus undo.
- Stored: darts needed per target and total darts per session.

**X01**
- Start score: 301 / 401 / 501 / 701 / custom. Double-out on by default (toggle), double-in off by default (toggle).
- Bust rule: score below 0, exactly 1 (with double-out), or 0 without a double → turn reverts.
- Match format: first to N legs (default 1). Starting player rotates per leg.
- Input: number pad 1–20 + 25 with Single/Double/Triple modifier and Miss; undo last dart (across turns too). Checkout suggestion shown when remaining ≤ 170.
- 1–6 players, chosen from a saved player list (names, one marked as "me"). Players can be added on the fly.

## Stats (v1)
Per player, over time (chart) and per game:
- **X01:** 3-dart average, first-9 average, checkout % (doubles hit ÷ darts thrown at a finishable double), highest checkout, 100+/140+/180 counts, darts per leg, hit distribution per segment (heatmap-like table), doubles/triples hit frequency.
- **Around the Clock:** total darts per session (trend + personal best), average darts per target (shows weak numbers).
- Note: per-dart input records what was **hit**, not what was **aimed at**. "Accuracy" stats are therefore approximations (except checkout %).

## Data model (D1)
- `players(id, name, is_me, created_at)`
- `games(id, type['x01'|'atc'], status['finished'|'abandoned'], settings_json, started_at, finished_at, winner_player_id)`
- `game_players(game_id, player_id, order)`
- `darts(id, game_id, leg, player_id, turn, dart_no, segment[0-25], multiplier[0-3], score, is_bust)` — one row per dart; segment+multiplier is the same shape camera detection will produce later.
- `atc_targets(game_id, player_id, target, darts)` — darts needed per target.
- Stats computed in SQL on read (data volume is small).

## Later (not v1)
- Own-phone multiplayer: real accounts; `players` gets an optional user link, existing data stays.
- Camera detection (v2/v3): fills `darts` instead of the keypad. Reliable detection is hard (commercial systems use 2–3 fixed cameras); to be scoped separately.
- Option to move to Hetzner + Coolify if Cloudflare ever stops fitting.
- Native app path (Konsti: "Capacitor or TWA later"): **TWA** for a Play-Store/APK wrapper with updates via the website, or **Capacitor** (+ Capgo for OTA) if camera detection needs native performance. Both reuse the same React app. Rejected: Flutter + Shorebird, React Native + Expo (full rewrites), Electron (desktop only).

## Left to the builder
Visual design details, component structure, exact chart types, checkout-table source, test setup.
