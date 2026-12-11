# UI revamp: design (inputs collected, design not started)

Builds on `docs/design/information-architecture.md` (what is shown, when, to whom, under which name). This spec will decide how: design-system parts, behaviour, data and build order. Until the design work starts it only collects what was decided or found elsewhere, so nothing gets lost.

## Decided in the IA discussion, to build
- **Player profile:** one profile per player with a section per game played. Recomputed on the server after each synced game, kept on the phone so it works offline. X01: one 3-dart average and one scoring average (without darts before doubling in and darts once a finish is possible) across all X01 games; "your usual" during play compares by finish rule without showing that split. Shown in setup on request (IA M3b).
- **Form over the game:** form figure after each turn, per player, in the player details (IA I39).
- **Highlights:** detection rules per game, beginner and advanced levels plus personal best turn (IA I38). Level-based highlights are on the roadmap (`docs/roadmap/player-levels.md`), not in this revamp.
- **End of game:** a celebration moment with winner, final scores and new personal bests; animation to design.
- **History:** past games can be opened (result and player details); needs the game's darts from the server.
- **Setup:** rules reachable; player profile reachable; same title and "Start" in all games.
- **Home:** resume shows progress and the word "Resume".
- **Stats:** one recipe for all games; filter by comparison group (IA I1); ATC default follows the data.
- **Words:** apply IA section 6 everywhere.
- **Turn feedback (Konsti):** which dart of the turn is next must be clear at all times. After the 3rd dart (or a turn-ending dart) the finished turn's darts and total stay up for a few seconds, then a transition makes the move to the next turn visible. Purpose: confirmation that everything was entered correctly.

## Found in the v1.1 audits, to address in the design
Copies of the audits and IA reviews: `.superpowers/ui-revamp/audits/` (git-ignored, on this machine).
- Status row reflows the game screen when a message appears; message timing differs per game.
- No success/penalty colour roles; bust colour reused for errors and Halved.
- Missing parts: turn header, board slot, this-turn darts, event line, result layout, player-sheet skeleton, save-failed banner, format helpers.
- Game logic inside ds parts (Scoreboard takes X01 types, PlayerStrip `flash` means bust).
- Dead parts and tokens (Switch, Banner checkout, Button outlined, `close`/`sync` icons, `--z-toast`, `--sp-6`).
- Guard gaps: font size/weight, durations, focus-visible on all tappables, colour keywords.
- v1.1 parked items: setup title / "Start", Off vs No limit, Sessions vs Games, ATC stats default filter, solo "Anna wins", last turn total, bust treatments.
