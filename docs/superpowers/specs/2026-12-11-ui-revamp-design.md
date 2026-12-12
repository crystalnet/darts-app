# UI revamp: system design

**Status:** system level, ready for approval. **[call]** marks decisions made by Claude after the builder check, to be checked by Konsti. Each piece (section 9) gets its own detailed spec and plan before it is built.
**Builds on:** `docs/design/information-architecture.md` (the IA: what is shown, when, to whom, under which name; item IDs `I…`, moments `M…`). This doc decides how: structure, parts, behaviour, data and order.

## 1. Intent

Every game should show its information the same way: the content differs per game, the form does not. Today each game screen is built by hand, so they drift (five bust treatments, four copies of the "who is throwing" block, last turn shown nowhere). The fix is structural: one model of what a play screen shows, one template that shows it, and games that only supply their content.

**Goals**
- Every IA item has exactly one part that shows it, used by every game.
- Entering darts gives clear confirmation: which dart is next; after a turn, its darts and total stay visible briefly, then the move to the next turn is visible.
- Nothing on a game screen jumps when a message appears.
- Consistency is enforced by structure and tests, not by care.

**Non-goals:** a new visual identity (the Material 3 dark look in dartboard colours stays, `CONVENTIONS.md`); new games; own-phone multiplayer; player levels (roadmap).

**Anti-goals** (would make this a failure even if it works)
- A game screen that builds its own layout again.
- Feedback that blocks input: a fast thrower must never wait for an animation.
- More on screen than the IA asks for.

## 2. Approach

Picked by Konsti: **C, hybrid.** This system design covers all pieces at the level of kinds of parts, behaviour and order; each piece then gets a detailed spec, built one after another, starting with pieces 1 and 2.
- A (one full spec for everything, then build) was rejected: long before anything can be tried on the phone, and later screens would be decided before the new play screen is used.
- B (one spec per piece, no system view) was rejected: later pieces would force rework in earlier ones.

## 3. Architecture: the play model

The centre of the design. Today each `*Game.tsx` reads its own domain view and decides what to show. Instead:

1. **`PlayModel`** (new, `src/domain/play/model.ts`): one plain-data description of a play screen, in IA terms. Every field maps to an IA item:

| Field | IA | Content |
|---|---|---|
| `title`, `progress` | I1, I2, I18 | game name + settings line; "Round 4 of 7" / "Leg 2" / none; 121 adds the round target ("Target 123") |
| `current` | I3 | player id and name (multiplayer) |
| `aim` | I5 | `{ value, label }`, e.g. `141` "Remaining", `7` "Target", `Any double` |
| `aimHelp` | I6, I9, I20 | one of: checkout route, turn status, final turns; or none |
| `form` | I14 | `{ label, value }`, e.g. "Average" 42.3 |
| `reference` | I15 / I16 | text vs your usual or pace; empty until the profile exists (piece 4) |
| `turn` | I7, I8, I10 | 3 dart slots (label or empty), index of the next dart, turn total; 121 with a dart limit also darts left in the round |
| `lastTurn` | I11 | for the current player: text and kind (normal, penalty, success) |
| `standings` | I12, I4, I11, I17 | per player: name, value, last turn, legs/rounds won, current, next |
| `board` | aim board | what to light, or none |
| `pad` | I7 input | `full`, `hitMiss`, or `numberRings` (single/double/triple/miss of one number) |
| `finishedTurn` | I11, M6 | the turn that just ended: player, darts, total, event; drives the hold (section 5) |
| `finished` | → M12 | the result, see section 8 |

2. **Adapters** (new, one per game, `src/domain/play/<game>.ts`): pure functions `toPlayModel(game, names, profile?)`. They are the only place that knows the game. Written test-first, like the domain rules.
3. **Events** (new, `src/domain/play/events.ts`): `eventsFor(before, after)` compares the game before and after a dart and returns `GameEvent[]` with a kind (penalty, success, highlight, info, problem), a text, the player and, for highlights, a level (beginner, advanced, personal). Pure and tested; replaces the per-screen bust/halved/leg flags.
4. **`PlayScreen`** (new template, replaces `GameLayout`): renders a `PlayModel` plus events in fixed slots, owns the turn-confirmation timing (section 5), the Undo, Quit and rules wiring. Game screens shrink to: load game, call the adapter, pass the pad handler.

**Why this way:** the per-game differences become data, so the screens cannot drift; everything that decides what is shown is a pure function with tests; the template is the only layout. **Alternative considered:** keep per-game screens and share more small parts. Rejected: that is today's approach, and it drifted within one release.

## 4. Parts: which part shows which IA item

| IA item | Part | Status |
|---|---|---|
| I5 aim figure, I3 name, I14 + I15/I16 | `TurnHeader`: name, `BigNumber`, one context line | new (replaces four screen-CSS copies and the X01 big card) |
| I7, I8, I10 | `TurnDarts`: 3 slots, the next one marked, total | new (replaces `DartDots` and the X01-only chips) |
| I11, I21, I38 | `EventLine`: shows the current player's last turn; an event replaces it while it lasts | new (replaces status-row banners and per-screen timers) |
| I12, I4, I11 others, I17 | `PlayerStrip`, the other players only, in throw order (next player first, labelled "Next"; rotates each turn); value, last turn; tiles look tappable (open the player sheet) | changed (generic; `Scoreboard` and the in-game ATC table go) |
| I6, I9, I20, board | `AimSlot`: board or checkout route or turn status; one size and hide rule | new (replaces three board slots and `CheckoutAim` placement) |
| I7 input | `DartPad` family: one key style; `full`, `hitMiss`, `numberRings` | changed (`ShanghaiPad` renamed by shape) |
| I22, I23, I39 | `PlayerSheet`: summary facts, form-over-the-game chart, turn list | changed (one skeleton, one file location) |
| I24, I25, celebration | `ResultLayout`: headline, vs personal, standings table with one column spine, actions | new (replaces `ResultPanel` + five hand-built tables) |
| I21 problem, I28 | On the play screen: `EventLine` (problem kind). On setup and result: `SaveFailedBanner`, one text, one place per template | new |
| I37 | `ProfileSheet` | new (piece 4) |
| I34, I24 past | History row opens the past game's `ResultLayout` | changed (piece 5) |
| I31, I30, I32 | Stats section recipe: tiles, trend chart, detail | changed (piece 5) |

Shared helpers: one `format` module (averages, percentages, target labels, player lists); one `useGameEvents` hook for timing.

## 5. Behaviour rules

- **Dart marker:** `TurnDarts` always shows which of the 3 darts is next; entered darts show what they hit.
- **Turn confirmation:** when a turn ends (3rd dart, bust, checkout, halving), the finished turn's darts and total stay in `TurnDarts` and `EventLine` for a hold time (token `--dur-turn-hold`, start value 2 s, to tune on the phone). Then a short transition shows the change to the next player.
- **During the hold the screen belongs to the finished thrower:** header (name, aim figure after the turn, form) and aim slot stay on them. **[call]**
- **Rotation:** the header shows the thrower, the strip the others in throw order; the first tile carries a "Next" label so the order reads without explanation. Switching is automatic, in two visible steps: (1) the hold shows the finished turn (all 3 darts, including the last one, and the total); (2) the finished player leaves the header to the end of the strip and the new player comes up into the header, both animated, so everyone sees the player changed. With 2 players the strip always shows the opponent. A game-ending turn holds, then the result appears.
- **Leg and round ends (M8):** the turn hold plus a success or info event ("Leg won", "Checkout", "No checkout"), followed by an info event naming who starts the next leg or round (I19). Nothing more. **[call]**
- **Input never waits:** entering a dart during the hold ends it at once and the dart counts for the next turn. Undo during the hold reopens the finished turn.
- **Events:** one slot, one look per kind (colour role + text), one message time (token `--dur-message`). The next dart or Undo clears it; then the slot falls back to the last turn. A problem ("Could not save") is the exception: it takes the same slot and stays until the game is saved, so the play screen needs no extra banner space. **[call]** Penalty also pulses the header once (the penalised player is still in it during the hold). **[call]** Highlights show their level: personal and advanced read stronger than beginner.
- **Nothing jumps:** every slot keeps its height when empty.
- **End of game:** the result enters with one celebration (winner, final scores, new personal bests). It respects reduced motion and never delays Undo, Play again or Home.
- **Reduced motion:** all transitions and the celebration become instant; holds and message times stay (they carry information, not decoration).

## 6. Tokens and rules

- **Colour roles** (layer 2): add `--success`, `--penalty`, `--highlight`, `--info`; `--error` only for problems (save failed, wrong password). `--bust` becomes `--penalty` (also for Halved). Banner tones follow the event kinds; the unused `checkout` tone goes.
- **Type:** weight tokens (regular, medium, bold, heavy); every big figure through `BigNumber`.
- **Motion:** `--dur-turn-hold`, `--dur-message`, `--dur-transition`; the celebration uses these too.
- **Removed:** `Switch` atom, `Button outlined`, `size="l"`, icons `close` and `sync` if still unused, `--z-toast`, `--sp-6`.
- **Guards added:** font size, weight and durations only through tokens; `:focus-visible` on every tappable class; no colour keywords; game screens may not import screen CSS (they have no layout of their own any more); a dead-part report.
- `CONVENTIONS.md` is updated with the slot model, event kinds and turn confirmation.

## 7. Data

- **Play model and events:** derived on the phone from the game, as today. No storage change.
- **Player profile (piece 4):** one profile per player, a section per game (IA I37), always available on the phone, including offline. Konsti suggested recomputing it on the server after each synced game. Two ways, to decide in the piece 4 spec: a stored profile updated when a game is saved (fast reads, needs a migration), or computed on request from the existing stats code and cached on the phone (no migration, slower request). In both, the phone keeps the last profile.
- **History drill-down (piece 5):** needs a way to fetch one past game with its darts; today the API has no `GET /api/games/:id`.
- **Past data availability (I29):** piece 4 tracks which games the phone's profile is missing (not yet synced) and whether it is offline; pieces 4 and 5 show it where the IA asks (M3b, M14, M16). **[call]**

## 8. Other screens

- **Setup:** one order (main setting, other settings, players), the game's name as title, "Start", rules and player profile on request. `SetupLayout` keeps the structure; per-game copies of the launch logic become one helper.
- **Home:** resume shows progress and "Resume".
- **Words:** IA section 6 applied everywhere, with a test for the replaced words where practical.

## 9. Pieces and order

| # | Piece | Ships | Depends on |
|---|---|---|---|
| 1 | Foundation: colour, type and motion tokens, `format` module, dead parts out, guards | nothing visible | – |
| 2 | Play screen: `PlayModel`, adapters, events, `PlayScreen` and its parts, all five games moved | the new play screen, turn confirmation, last turn, events, highlights (fixed levels) | 1 |
| 3 | Player sheet and result: `PlayerSheet`, form over the game, `ResultLayout`, celebration | new details and result | 2 |
| 4 | Player profile: data, phone cache, `reference` filled, personal highlights, "New best", profile in setup | your usual and pace | 2, 3 |
| 5 | History, Stats, setup, Home, words | past games openable, one Stats recipe | 3, 4 |

Pieces 1 and 2 are specified and built together first. Each piece ships on its own and is play-tested on the phone before the next.

## 10. Open for Konsti

1. ~~X01 with 2 players~~ decided: X01 uses the same header and rotating strip as every game; the two big cards go.
2. ~~Solo games~~ decided: no strip; the space goes to the aim board and the reference line (vs last run or average).

## 11. Inputs

Decided in the IA discussion: player profile (one per player, X01 3-dart and scoring average, comparison by finish rule hidden), form over the game, highlight rules, end-of-game celebration, past games openable, setup and Home changes, Stats recipe with comparison-group filter, word list, turn feedback (dart marker, finished turn held, transition).
Audit copies and IA reviews: `.superpowers/ui-revamp/audits/` (git-ignored, on this machine). Parked from v1.1: setup title and "Start", Off vs No limit, Sessions vs Games, ATC stats default filter, solo "Anna wins", last turn total, bust treatments. All are covered by sections 4–8.
