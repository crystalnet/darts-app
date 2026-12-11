# Information architecture (draft for review)

What each person needs to know, at which moment, on which screen, and which design-system part shows it.
Built from the v1.1 audits (games, screens, design system). Items marked **[call]** are my proposals, to confirm or change. Nothing is built yet.

## 1. Principles

1. **Content varies by game, form does not.** Each game puts its most important number in the same place and the same style. Penalties, pads, last turn and progress are shown the same way everywhere.
2. **Variation needs a reason.** A game may differ only where the rules make it differ, for example a smaller pad because fewer things can score. Look, size and position never vary.
3. **Glance-first.** Play screens are read from a distance between throws: one big number, one line of context, everything else small.
4. **Nothing jumps.** Every slot keeps its height whether or not it has content.
5. **One word per concept** (section 7).

## 2. Who looks, and when

People: the **thrower** (what do I aim at, how am I doing), the **scorer** holding the phone (often the same person: did my entry register), the **others** waiting (where do we stand, who's next).

| Moment | Question | Answered by (slot, section 3) |
|---|---|---|
| Before a dart | What do I aim at? | Big number, aim board |
| After each dart | Did it register? What does this turn give so far? | This turn |
| Turn ends | What did that turn give? Bust? | Last turn, event line |
| Handover | Whose turn now? | Turn header name, Next badge |
| Any time | Where do we stand? How am I doing vs my normal? | Standings, context line |
| Any time | How far into the game? | Title progress |
| Game ends | Who won, how did I do vs my best/average? | Result |
| Later | How was that game? Am I improving? | History (tap a game), Stats |

## 3. Game screen: one anatomy for all games

```
┌─────────────────────────────────────┐
│ ←  501 · Leg 2 of 3            ⓘ Quit│  1 Title + progress
│    Double out                        │
│          [ aim board ]               │  2 Aim (only when it helps)
│  Konsti                              │  3 Turn header: name
│              141                     │    big number
│     Avg 42.3 · usual 39.8            │    context line
│  [T20] [T19] [ – ]           117     │  4 This turn: 3 dart slots + turn total
│  Last turn 60                        │  5 Last turn / event line (fixed height)
│ ┌Anna──┐┌Ben───┐┌Konsti┐            │  6 Standings: all players
│ │ 201  ││ 87   ││ 141  │            │    value + last turn, Next badge
│ │Last 45││Bust  ││Last 60│           │
│ └──────┘└──────┘└──────┘            │
│ [        input pad          ]        │  7 Input (one pad family)
│ [ Undo ]                             │  8 Undo
└─────────────────────────────────────┘
```

| # | Slot | Shows | Rule |
|---|---|---|---|
| 1 | Title | Game, settings in one line, progress as "n of N" | Progress always "Round 4 of 7" / "Leg 2 of 3"; never in the info line elsewhere |
| 2 | Aim | Board with the target lit, or the checkout route | Only where it helps aim; one size rule, one hide rule when space runs out |
| 3 | Turn header | Current player's name, **big number**, context line | Big number = what you need to know to aim (section 4). Context line = one secondary metric + your form vs your normal |
| 4 | This turn | 3 dart slots, filled with what was hit (`T20`, `S5`, `Miss`, `Hit`), turn total on the right | Same in every game; replaces dots and X01-only chips |
| 5 | Last turn / event | Default: the current player's last turn ("Last turn 60"). On an event (bust, halved, checkout, leg, Shanghai) it shows the event instead | Fixed height, one timing, one look per event role (section 5). Answers "always see my last turn's result" |
| 6 | Standings | Every player, including the current one (highlighted), in throw order: name, standing value, last turn; Next badge | One part for all games and player counts; solo: hidden, its space goes to the board **[call]** |
| 7 | Input | Pad for what can score in this game | One look, size and position; content may differ (section 4) |
| 8 | Undo | Below the pad | Same label everywhere: "Undo" |

## 4. Per game: what fills the slots

| Slot | X01 | Around the Clock | 121 | Shanghai | Halve-It |
|---|---|---|---|---|---|
| Title progress | Leg n of N (multi-leg) | – (big number is progress) | Round n of N (solo) / Round n (multi, first to N) | Round n of N | Round n of N |
| Aim | Checkout route at ≤ 170 | Board, target lit | Checkout route | Board, number lit | Board, target lit |
| **Big number** | Remaining | Target | Remaining | Round number (target) | Target |
| Context line | 3-dart avg this game · your usual avg **[call]** | Darts so far vs your usual at this target ("3 ahead of your average") | Darts left · target | Total · place ("2nd, 15 behind") | Total · place |
| This turn | Darts + turn total | Hit/Miss per dart + hits | Darts + turn total | Darts (S4/D4/T4) + points; Shanghai chance when S, D and T are in reach **[call]** | Darts + points on target |
| Last turn | Total or Bust | Hits ("2 hits") | Total or Bust | Points | +points or Halved (120 → 60) |
| Standing value | Remaining | Target | Rounds won | Total | Total |
| Pad | Full | Hit/Miss | Full | S/D/T/Miss of the round number | Full (targets include any double, any triple, bull) |
| Penalty event | Bust | – | Bust | – | Halved |
| Success event | Leg won · 180 **[call]** | Finished | Checkout | Shanghai | – |

Reduced pads (ATC, Shanghai) stay, **[call]**: entering a full dart there adds taps for nothing that scores. They must look like the full pad (same keys, size, position).

"Your usual" needs each player's averages on the phone during play. Today stats come from the server. **[call]** fetch a small per-player reference at game start and keep it with the game; play offline without it if the fetch fails (line then shows only the game's own figure).

## 5. Events: one system

| Role | Events | Look | Copy |
|---|---|---|---|
| Penalty | Bust (X01, 121), Halved (Halve-It) | Penalty colour in the event line + the player's standing tile pulses once | "Bust" · "Halved, 120 → 60" (name not needed: it's the current/just-finished player, highlighted) |
| Success | Checkout, Leg won, Shanghai, Finished, 180 | Success colour in the event line | "Checked out 121" · "Leg to Anna" · "Shanghai!" |
| Info | Round over, no checkout | Neutral | "No checkout, target 120" |
| Error | Could not save | Error banner at top, stays until resolved | One fixed text, one part |

One timing (a token, e.g. 2 s), cleared by the next dart or Undo; then the line falls back to "Last turn …". "Pass to {name}" banners go: the turn header name and Next badge already say it. **[call]**

## 6. Around the game

| Screen | What matters, in order | Changes from today |
|---|---|---|
| Home | Resume (game, progress, players), game list, sync state | Resume shows "Round 4 of 7 · Anna, Konsti" and the word "Resume" |
| Setup | Title = game name. Game options, most important first, then players. "Start" | Same order and title pattern in all five; "How to play" reachable here too |
| Result | Headline (winner; solo: your score) · vs your best/average ("New best", "+12 on your average") · table · Undo, Play again, Home | Common table spine: Player · score · Darts · key metric; winner marked by text, not colour only; settings shown under the title |
| Player sheet | Facts: score, darts, key metric, best turn · list of turns: chips, total, penalty mark | One skeleton for all five, one file location |
| History | Row: game + settings, date, players, outcome with score; tap opens the result view of that game | Rows become tappable |
| Stats | Player, game, the game's main setting filter · key metric tiles (incl. Games) · trend chart of key metric · game-specific detail | One recipe for all five sections |

## 7. Words

| Concept | Word | Replaces |
|---|---|---|
| 3 darts by one player | Turn | "visit", "Round n" in sheets |
| Everyone's turns at one target | Round | – |
| Game count | Games | Sessions |
| No dart limit | No limit | Off, No dart limit |
| Begin | Start | Start game |
| Undo | Undo | Undo last dart |
| Best figure | Best … (Best score, Best checkout, Fewest darts) | Highest checkout, Best (darts) |
| Penalty | Bust / Halved, sentence case | BUST |
| Setup title | Game name | "X01 setup" |

## 8. Design system: what it needs

| Need (slot) | Today | Proposal |
|---|---|---|
| Turn header (3) | Built 4× in screen CSS; X01 uses Scoreboard cards | New `TurnHeader`: name, BigNumber, context line |
| This turn (4) | DartDots (4 games) vs DartChip (X01) | New `TurnDarts`: 3 slots + total; DartDots retire |
| Last turn / event (5) | Banner + per-screen timers, status row mounts/unmounts | New `EventLine` + one `useGameEvent` hook; reserved height; token `--dur-message` |
| Standings (6) | PlayerStrip + X01 Scoreboard + ATC table | One `PlayerStrip` (value, last turn, next, penalty pulse); Scoreboard and in-game DataTable retire **[call: X01 duo loses its two big side-by-side cards]** |
| Aim (2) | 3 copied board slots + CheckoutAim | New `AimSlot` (board or route, one size/hide rule) |
| Input (7) | DartInput, HitMissPad, ShanghaiPad, separate styles | One pad family, shared key style; `ShanghaiPad` renamed by shape, not game |
| Colour roles | bust = error = halved; no success | Roles `--penalty`, `--success`, `--error`, `--info`; Banner tones follow roles |
| Type | No weight tokens; big numbers drawn 6 ways | Weight tokens; every big figure through `BigNumber` |
| Result | 5 hand-built tables, banner in 2 places | `ResultLayout` with the common spine and a highlight line |
| Player sheet | 3 file locations, no common facts | One skeleton + per-game facts list |
| Messages | Save-failed text ×15, EmptyNote misused | `SaveFailedBanner`; `Note` for info, `EmptyNote` for empty only |
| Formatting | toFixed ×6, targetLabel ×4 | One `format` module |
| Game logic in ds | Scoreboard imports X01 types, `flash` means bust | Parts take plain values; game words stay in screens |
| Dead parts | Switch, Banner checkout, Button outlined, 2 icons, 2 tokens | Remove |
| Guards | Spacing and hex only | Add: font-size/weight/duration tokens, focus-visible on all tappables, dead-part report |

## 9. Open for Konsti

1. "Current turn average" for X01: I read it as the 3-dart average of this game so far. Did you mean that, or the average of the turn being thrown?
2. X01 with 2 players: keep the two big side-by-side cards (a purposeful exception), or the same header + strip as every other game?
3. Solo games: hide the standings and give the space to the board, or show your own tile with best/average?

## 10. Carried from the v1.1 ledger

All parked items are covered above: setup title and "Start" (6, 7), Off/No limit (7), Sessions/Games (7), ATC stats default filter (6, Stats recipe), solo "Anna wins" (6, Result), last turn total (3, 5), bust treatments (5).
