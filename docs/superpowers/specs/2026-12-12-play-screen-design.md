# UI revamp pieces 1 and 2: foundation and play screen

**Status:** draft for review. **[call]** marks decisions made by Claude, to be checked by Konsti.
**Mockups (2026-12-13/14):** section 12 records what the mockups settled. Where it differs from sections 2–6, section 12 wins.
**Builds on:** `2026-12-11-ui-revamp-design.md` (system design, approved; "SD §n" below) and `docs/design/information-architecture.md` (IA items `I…`, moments `M…`).
**Scope:** piece 1 (foundation) and piece 2 (play screen, all five games). The result screen and player sheets stay as they are until piece 3; `reference` stays empty until piece 4.

## 1. What changes for the player

- Every game shows the same screen shape: top bar, header (who throws, the big number, form), the 3 darts of the turn, one message line, the aim slot, the strip of the other players, the pad, Undo.
- Which dart is next is always marked. After the 3rd dart (or a bust, checkout, halving) the finished turn stays visible for 2 s, then the player change is animated.
- Each player's last turn is always visible: the thrower's in the message line, the others' in their strip tiles.
- One look per event kind (bust and halved look the same). New: highlights (fixed levels) and game form for ATC, Shanghai and Halve-It.

## 2. Screen anatomy

Top to bottom, every game, every moment of play. Every slot keeps its height when empty (SD §5 "Nothing jumps").

| Slot | Part | Shows |
|---|---|---|
| Bar | `TopBar` (exists) | ←, title with progress (I1, I2), info, Quit |
| Header | `TurnHeader` | name (multiplayer), legs/rounds won (I17) next to the name, `BigNumber` aim figure with its label (I5), context line: form (I14) and, from piece 4, reference (I15/I16) |
| Darts | `TurnDarts` | 3 slots: entered darts as labels, the next slot marked; turn total (I8); 121 with a limit: "n darts left in round" (I10) |
| Message | `EventLine` | the thrower's last turn (I11), replaced by an event while it lasts (I21, I38) |
| Aim | `AimSlot` | dartboard and/or one help line: checkout route (I6), turn status (I9) or final turns (I20) |
| Strip | `PlayerStrip` | multiplayer only: the other players in throw order; first tile labelled "Next"; per tile name, standing (I12), last turn (I11), legs/rounds won (I17) |
| Pad | `DartPad` | `full`, `hitMiss` or `numberRings` |
| Undo | `Button` | as today, below the pad |

Solo: no strip; its height goes to the aim slot (SD §10).

**Redundancy check** (CONVENTIONS "No redundancy"): the thrower appears only in the header; the turn total appears only in `TurnDarts`, so during the hold `EventLine` shows only an event, never the total again.

Exact sizes, colours and the animation's look are settled with mockups before the parts are built (section 9).

## 3. Piece 1: foundation (ships nothing visible)

1. **Tokens** (`tokens.css`):
   - Colour roles `--success`, `--penalty`, `--highlight`, `--info`, plus `--on-…` pairs where text sits on them. `--bust` is renamed `--penalty`. `--error` stays only for problems. Start values: success = primary green, penalty = error red, info = on-var grey, highlight = a new raw gold. **[call]** Final values come from the mockups.
   - Weights `--fw-regular` 400, `--fw-medium` 500, `--fw-bold` 700, `--fw-heavy` 800.
   - Motion `--dur-turn-hold` 2000ms, `--dur-message` 2500ms, `--dur-transition` 300ms. JS reads them from `src/ui/ds/motion.ts`, which mirrors the values; a test checks the mirror matches `tokens.css`. **[call]** This is simpler than reading CSS at runtime, and the timers work in tests.
2. **`format` module** (`src/domain/format.ts`): `average(n)` (1 decimal), `percent(r)`, `count(n, word)` ("1 dart", "6 darts"), `nameList(names)` ("Anna and Ben"), `atcTargetLabel`, plus a re-export of Halve-It's `targetLabel`. `resultHeadline` and `stats/format.ts` move onto it. In the domain because the adapters need it.
3. **Dead parts out**, driven by a dead-part report test (exported ds parts with no importer outside `ds/` and tests):
   - `Switch` (the button; `SwitchVisual` stays, `SettingRow` uses it)
   - `Button` `outlined`
   - `--z-toast`, `--sp-6`
   - icons `close` and `sync` if still unused
   - `size="l"`: AboutSheet uses it, so AboutSheet moves to the default size first. **[call]**
4. **Guards** (in `tests/ui/ds/`):
   - font size, weight and durations only through tokens
   - `:focus-visible` on every tappable class
   - no colour keywords (`red`, `white`…) in CSS
   - the dead-part report
   - The guard that stops game screens importing screen CSS comes in piece 2, when that CSS is gone.

## 4. Piece 2: the play model

`src/domain/play/model.ts`, plain data. Names follow SD §3; the fields piece 2 adds or changes are spelled out here.

```ts
type PlayModel = {
  title: string                       // I1 + I2, as the bar shows it today
  current: { id: string; name: string; won?: number }
  aim: { value: string; label: string; size: 'huge' | 'display' }   // I5
  form: { label: string; value: string } | null                    // I14
  reference: string | null            // piece 4
  turn: { darts: string[]; next: 0 | 1 | 2 | null; total: string | null; roundDartsLeft: number | null }
  lastTurn: TurnText | null           // I11, current player
  others: StripPlayer[]               // throw order after the current player; [] when solo
  aimSlot: { board: Highlight[] | null; help: string | null }       // I6 / I9 / I20
  pad: { kind: 'full' } | { kind: 'hitMiss' } | { kind: 'numberRings'; number: number }
  finishedTurn: FinishedTurn | null   // set when the last dart ended a turn
  finished: boolean
}
type TurnText = { text: string; kind: 'normal' | 'penalty' | 'success' }
type StripPlayer = { id: string; name: string; value: string; lastTurn: TurnText | null; won?: number }
type FinishedTurn = { key: string; player: { id: string; name: string; won?: number }; aim: PlayModel['aim'];
                      darts: string[]; total: string | null; form: PlayModel['form'] }
```

- **Strip order:** the other players in seating order, starting after the current player, which is the throw order. 121 rotates who starts a round, but within a round the order is the seating order, so this holds. ATC players who have finished move to the end of the strip and never get "Next". **[call]**
- **X01 double in:** the rule exists (`settings.doubleIn`; the darts before doubling in score 0). The adapter shows "Needs a double" while the player's remaining equals the start score.
- **Adapters:** `src/domain/play/{x01,atc,g121,shanghai,halveIt}.ts`, each `toPlayModel(game, nameOf): PlayModel`. They are pure, test-first, and the only code that knows the game. `finishedTurn.key` identifies the turn (leg/round, player, turn number), so the screen can tell a new hold from a re-render.
- **Per-game content** (IA I5–I20; the words follow IA §6):

| | Aim (I5) | Form (I14) | Aim slot | Pad | Strip value / last turn |
|---|---|---|---|---|---|
| X01 | remaining, "Remaining"; "Needs a double" before double in | "Average" this game | board + route only when a finish is possible (I6) | full | remaining / total or "Bust" |
| ATC | target, "Target" ("Bull") | "Hit rate" | board always; help: final turns (I20) | hitMiss | target, or "Finished" + darts **[call]** / "n hits" |
| 121 | remaining, "Remaining"; title carries "Target 123" (I18) | "Checkouts" n of rounds | board + route only when a finish is possible | full | remaining / total or "Bust" |
| Shanghai | round number, "Target" | "Hit rate" | board always; help: missing S/D/T for a Shanghai (I9), "Final round" (I20) | numberRings | total / points |
| Halve-It | target, "Target" | "Hit rate" | board always; help: "Safe" once the target was hit this turn (I9), "Final round" (I20) | full | total / "+n" or "Halved" |

  - Hit rate = darts on the target ÷ darts thrown (IA I14).
  - The aim slot keeps one height per game, so X01 and 121 show empty space when no finish is possible. **[call]** Nothing jumps; the mockups decide whether X01 gets a smaller slot.
  - 121 solo drops today's last-rounds list, because the IA has no such item (the rounds stay in the player sheet). Solo 121 shows "Round n of N" in the title, and the freed space goes to the aim slot. **[call]**

## 5. Piece 2: events

`src/domain/play/events.ts`: `eventsFor(before: CurrentGame, after: CurrentGame): GameEvent[]`. It is pure and tested, and replaces every per-screen bust/halved/leg/pass flag.

```ts
type GameEvent = { kind: 'penalty' | 'success' | 'highlight' | 'info' | 'problem';
                   text: string; playerId: string | null; level?: 'beginner' | 'advanced';
                   when: 'hold' | 'after' }   // shown during the hold, or after the player change
```

- **Penalty:** "Bust" (X01, 121), "Halved" (HI). **Success:** "Leg won" (X01), "Checkout" (121), "Shanghai" (Sh), "Finished" (ATC, when a player completes). **Info:** "No checkout" (121). These all show during the hold.
- **Follow-up info**, shown `after` the player change: "Ben starts leg 2" / "Ben starts round 3" (I19). **[call]** It belongs to the new player, so it waits until they are in the header. At most one per turn: legs exist only in X01, rounds only in 121.
- **Highlights, fixed** (IA I38):

| Game | Beginner | Advanced |
|---|---|---|
| X01 | turn 100–139 "Ton" | 140–179 "Ton 40", 180 "180", checkout of 100+ "Ton checkout" |
| 121 | checkout within 2 turns "Quick checkout" | checkout in 1 turn "One-turn checkout" |
| ATC | all 3 darts hit "3 in a row" | same with Doubles or Triples ring |
| Shanghai | all 3 darts on the number "3 on target" | – |
| Halve-It | all 3 on target "3 on target" | same on a double, triple or bull target |

  - The highlight texts are my wording **[call]**. "Ton" and "180" come from the IA.
  - No level setting: beginner and advanced highlights are both always on (Konsti: all beginner events, plus the advanced ones in case they happen). A turn gets at most one highlight, the highest that applies (180 shows "180", not "Ton"). The level only changes how strongly it reads.
  - Personal highlights ("Your best turn") need the profile and come in piece 4.
- **One event per hold**, by priority: penalty, then success, then highlight, then info. When a success and a highlight coincide (a 120 checkout winning a leg), the text joins them: "Leg won, Ton checkout". **[call]**
- **Problem** "Could not save" is not computed here. The session (section 7) raises it, and it stays until a save succeeds (SD §5).

## 6. Piece 2: timing (`PlayScreen` + `useTurnHold`)

- **Hold starts** when a dart was added and the new model's `finishedTurn.key` differs from the last one held. It never starts on load, on Undo or on a re-render.
  - The adapter sets `finishedTurn` from game state alone: whenever the last throw ended a turn, including after a reload. Whether to hold is decided only in `PlayScreen`, which knows that a dart was just added.
- **During the hold** (`--dur-turn-hold`), `PlayScreen` renders:
  - the header from `finishedTurn` (player, aim after the turn, form)
  - `TurnDarts` with the finished darts and total
  - `EventLine` with the hold event (or empty)
  - the strip with the others relative to the finished player, so the new current player sits first, labelled "Next"
- **Player change:** after the hold, one transition (`--dur-transition`). The finished player leaves the header and their tile enters at the end of the strip. The new player's tile leaves the strip and the new player enters the header. The dart slots clear. Solo: only the dart slots clear. CSS only, no animation library. **[call]**
- **After the change**, an `after` event shows in `EventLine` for `--dur-message`, then the line returns to the last turn.
- **Input never waits:**
  - A dart during the hold ends the hold at once (no transition) and counts for the new player.
  - Undo during the hold cancels it and shows the reopened turn.
  - An open sheet blocks input as today.
- **Game end:** the screen keeps the play view through the hold (same timer, no player change), then shows the result (today's `ResultPanel` until piece 3). A dart cannot end this hold early, because the pad is gone; Undo during it reopens the turn. Undo on the result goes back to play without a hold. **[call]**
- **Reduced motion:** the transition is instant; the hold and message times stay.
- **Penalty pulse:** the header pulses once at the start of a penalty hold (SD §5).
- **Accessibility:** `EventLine` is a live region; penalty and problem use `role="alert"`. The player change announces "Next: Ben".

## 7. Piece 2: the shell

- **`useGameSession(type)`** (`src/ui/play/useGameSession.ts`). It holds the load / save / add dart / undo / quit / save result / play again logic that each `*Game.tsx` copies today. Per game it uses a small registry: derive, add, undo, toPayload, toPlayModel. It also raises and clears the "Could not save" problem.
- **`PlayScreen`** (`src/ui/ds/templates/PlayScreen.tsx`) replaces `GameLayout`. It owns the slots in section 2, the hold, the rules sheet, Quit confirm and Undo.
- Each `*Game.tsx` shrinks to:
  - the session hook
  - `PlayScreen` with the model and a pad handler
  - while finished, today's result block (until piece 3)
  - its player sheet
- **Retired:**
  - `GameLayout`, `Scoreboard`, `DartDots`, `StatusRow`
  - `Banner` tones `pass` and `checkout`
  - the screen CSS files `x01`, `atc`, `g121`, `shanghai`, `halveIt`
  - the in-game ATC table and the X01 big cards
  - `ShanghaiPad` becomes the `numberRings` pad
- **New guards:**
  - game screens import no screen CSS
  - `GameLayout` / `Scoreboard` are not imported
  - every play screen renders through `PlayScreen`

## 8. Tests

- **Adapters, events, `useTurnHold`:** unit tests first, with fake timers for the hold. Cover every row of the tables in sections 4 and 5.
- **UI tests per game** (`tests/ui/*.test.tsx`): the behaviour assertions stay (a dart registers, bust, leg won, undo, quit, result). Selectors move to the new parts. The layout tests tied to the retired screen CSS go.
- **Checks before done:**
  - `npm test`, `npm run typecheck`, `npm run build`
  - a run on the phone-sized viewport with Playwright for each game, including a hold, a bust and a game end

## 9. Order of work

1. Piece 1 in full (tokens, format, dead parts, guards).
2. Mockups of the play screen (header, darts, message line, strip, hold and transition) in the browser for Konsti. This settles sizes, colours and the motion. **Hard stop:** no part of step 4 is built before Konsti approves the mockups; step 3 may run meanwhile.
3. Model, adapters and events, test-first, game by game.
4. Parts and `PlayScreen`, then the games moved one by one: X01, 121, ATC, Shanghai, Halve-It.

Piece 1 can ship on its own. Piece 2 ships when all five games are moved.

## 10. Left to the builder

- Internal names inside parts and CSS class names (following `CONVENTIONS.md` and the class-collision guard).
- How the registry is typed.
- Splitting files to stay under 300 lines.

## 12. Mockup decisions (2026-12-13/15)

Settled with Konsti on clickable mockups (X01, ATC; static ones for Shanghai, Halve-It, 121). They change sections 2, 4 and 6 as follows. The zone and wording rules also went into `CONVENTIONS.md` ("Screen zones", "Words on screen").

**Layout, every game, top to bottom**
1. Bar.
2. Header: name (multiplayer) with "1 leg" chip; the big number **without a label** ("Remaining" and "Target" go); one line `Avg 52.1 · Last 60` (ATC: `Rate 71% · Last 3`).
3. Darts: 3 slots, centred, **no turn total beside them**. The next slot has a green outline, the same fill as the others and the dash.
4. Info line (replaces `EventLine` and the aim slot's help line): while throwing, the hint (X01/121 checkout route, ATC "Final turn", later the Shanghai and Halve-It hints); after the turn, the pop-up.
5. Strip (multiplayer). Fixed place: directly under the info line, in every game.
6. Middle: the board where the game uses one (ATC, Shanghai, Halve-It); X01 and 121 show **no board**, the middle stays empty. It takes the remaining height.
7. Pad, Undo.

**Turn end**
- Pop-up in the info line: `Score 45` (ATC `Hits 2`) in neutral grey. An event takes its place: Bust (penalty red), Leg won / Finished (success green), 180 / Ton 40 (gold), Ton / 3 in a row (gold outline, beginner). A highlight with a score reads `Ton · 120`.
- The pop-up stays fully visible for the whole hold and fades out together with the header when the switch starts.
- During the hold the header's `Last` keeps the **previous** turn; only the pop-up shows the new one.
- Timing: hold **1500 ms**, switch **500 ms** (tokens `--dur-turn-hold`, `--dur-transition` change accordingly).
- Switch: the old header shrinks down towards the strip and fades; the "Next" tile rises; the other tiles shift left; the old player's tile enters at the end; the new header rises in.

**Strip tiles**
- Tiles share the row width; never scroll.
- "Next": a small tab on the first tile's top edge, green text, no fill, no green tile outline.
- 1–3 tiles: name (+ "1 leg" chip) on top; the score at the left below it, with the two stats stacked to its right (`Avg 25.0` / `Last 45`).
- 4–5 tiles: name, score, `Last` stacked; no Avg, no legs chip. Long names end in "…".
- ATC finished player: `Done`, with `Rate 54%` / `Darts 39`; never "Next", at the end of the strip. (Replaces the "48 darts" tile value.)

**Solo:** no strip; the middle (board) grows.

**Hold progress line:** a thin line directly under the darts fills from left to right during the hold, so the player sees the app is about to switch. Only during the hold.

**Pop-up colours:** as listed under "Turn end" (OK'd 2026-12-15).

**Shanghai, Halve-It, 121 (2026-12-15)**
- Shanghai, Halve-It: the big number is the round's **target** (Halve-It text targets like "Any double" at display size); the total goes in the line below: `Total 24 · Rate 60% · Last 9`. Strip tiles show the total with `Rate` / `Last`.
- Shanghai: board (current number lit) and a 2×2 pad: `S3`, `D3`, `T3`, `Miss`. Hint while throwing: what is missing for a Shanghai ("For a Shanghai: T3"). Pop-up "Shanghai" (success green).
- Halve-It: **no board** (the full pad leaves no room; the big text names the target). Hint "Safe" once the target was hit. Pop-up "Halved" (penalty red); the header total is already halved during the hold. A halved turn's `Last` reads "Halved".
- 121: title `121 · Round 2`; the round target goes in the line under the number: `Target 122 · Out 1/1 · Last 60`. Info line with a dart limit: `Darts left 8 · Checkout T10 D16`. Pop-up "Checkout" (green). Strip tiles: remaining with `Out` / `Last`.

**Ring colours on the pads** (board colours): Single sisal, Double board red, Triple board green, Miss board black (the outer ring). Shanghai's keys get a tinted fill of their colour. In the full pad the Single/Double/Triple row is tinted, the selected one filled in its full colour; number keys stay neutral, Miss is black. ATC's Hit/Miss pad: Miss becomes black too (Hit stays green), so Miss looks the same everywhere.

**Spacing:** more space between the strip and the board (mockup: 14 px).

**Settings page (device):** a new Settings page, reached from a gear icon on Home, for settings of this device. Two sliders: "Pause after turn" (the hold, default 1.5 s) and "Switch speed" (the switch, default 0.5 s). Both snap to an increasing scale: 150, 300, 500, 1000, 1500, 2000 ms. Reduced motion: the switch is instant, the pause stays. No preview. Later home of "Dart input: Grid / Board" (`docs/roadmap/board-input.md`).
