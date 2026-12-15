# Play screen implementation plan (piece 2, visible half)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every game plays on one `PlayScreen`, built from shared parts, with the turn hold and player switch from the mockups. There is also a device Settings page for the two timings.

**Architecture:**
- **Domain:**
  - `src/domain/play/` already turns each game into a `PlayModel` and computes events.
  - Task 1 reshapes the model to the mockup decisions (spec §12).
- **UI:**
  - New parts in `src/ui/ds/components/play/`.
  - A `useTurnHold` hook for the hold and switch timing.
  - A `PlayScreen` template.
  - A `useGameSession` hook that replaces the copy-pasted session logic of the five `*Game.tsx` screens.
- **Moving the games:** one game per task. Then the old parts are retired and guards are added.

**Tech Stack:** TypeScript, React 18, Vite, Vitest + Testing Library, plain CSS with custom properties.

**Spec:** `docs/superpowers/specs/2026-12-12-play-screen-design.md`.
- **§12 wins over §2–7 wherever they differ.** Read §12 first, then §6 (timing) and §7 (shell).
- Also read `docs/design/CONVENTIONS.md`, in particular "Screen zones" and "Words on screen".

**Mockups (visual reference, sizes and motion):** these are approved, so copy their sizes, spacing and motion. Colours always come from tokens.
- `docs/design/mockups/play-x01.html`: X01; the clickable switch animation and the 1–5 player density.
- `docs/design/mockups/play-atc.html`: ATC. Its Miss key is still red there; the spec now says black.
- `docs/design/mockups/play-others.html`: Shanghai, Halve-It and 121, plus the ring colours.

## Global Constraints

- **UI rules:**
  - UI follows `docs/design/CONVENTIONS.md`: screens compose `src/ui/ds/` parts; no raw `<button>`/`<input>` outside `ds/`.
  - No hex colours outside `src/ui/ds/tokens.css`. No one-off CSS in screens.
  - Guard tests in `tests/ui/ds/` are never weakened to make a change pass.
- **Screen zones, every game:**
  - **Top:** bar, header, darts, info line, strip (fixed place, never pushed down).
  - **Middle:** the board, which takes the remaining height and shrinks first.
  - **Bottom:** pad, Undo.
- **Words on screen:**
  - Short label, then the value: `Avg 52.1`, `Last 60`, `Rate 71%`, `Total 24`, `Out 1/1`, `Target 122`, `Darts 39`, `Score 45`, `Hits 2`.
  - The big number has no label.
  - Sentence case.
- **Timing:**
  - `--dur-turn-hold: 1500ms`, `--dur-transition: 500ms`, `--dur-message: 2500ms`.
  - The device settings override hold and switch. Steps: `150, 300, 500, 1000, 1500, 2000` ms.
  - Reduced motion: the switch is instant; hold and message stay.
- **Ring colours:** Single = `--sisal`, Double = `--board-red`, Triple = `--board-green`, Miss = `--board-black`.
- **Domain code:** `src/domain/` has no React and no `src/ui` imports. Rules are pure, and the test is written first.
- **Commands:** `npm test`, `npm run typecheck` and `npm run build` must pass at the end of every task.
- **Git:**
  - Branch `ui-revamp-play-screen`, never main. Commit after each task, never push.
  - End each commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **File size:** keep files under 300 lines.

## Review Focus

1. **A dart tapped during the hold:**
   - It ends the hold at once, without the switch animation.
   - It counts for the new player.
   - The info line shows nothing left over from the old turn.
2. **Undo during the hold, and right after the switch:**
   - It reopens the turn.
   - It never starts a new hold.
   - The header shows the reopened player.
3. **Reload:** a reload after a finished turn (and on a finished game) shows the next player straight away, with no hold.
4. **Five players with long names (e.g. "Maximilian-Alexander"):** the strip fits the row without scrolling, names end in "…", and the pad and Undo stay fully on screen at 390×844.
5. **Settings at the extremes:** hold 150 ms with switch 2000 ms, and hold 2000 ms with switch 150 ms. Fast tapping still never loses or double-counts a dart. Under reduced motion the switch is instant.

---

### Task 1: Play model v2 (spec §12)

The adapters predate the mockups. Reshape the model to what the screen now shows; keep every adapter pure and test-first.

**Files:**
- Modify: `src/domain/play/model.ts`, `turns.ts`, `x01.ts`, `g121.ts`, `atc.ts`, `shanghai.ts`, `halveIt.ts`, `events.ts`, `index.ts`
- Test: `tests/domain/play/*.test.ts` (update; the existing cases are the base)

**Interfaces:**
- Produces (in `model.ts`, replacing `Form`, `form`, `reference`, `lastTurn`, `turn.total`, `turn.roundDartsLeft`, `aimSlot`):

```ts
export type Stat = { label: string; value: string; kind?: 'penalty' | 'success' };
/** Info line while throwing: a text and/or a checkout route (rendered as chips). */
export type Hint = { text: string | null; route: string[] | null };
export type StripPlayer = PlayerRef & { value: string; stats: Stat[]; done?: boolean };
export type FinishedTurn = {
  key: string;
  player: StripPlayer;        // the finished player as their tile after this turn (Last = this turn)
  aim: Aim;                   // their big number after the turn
  meta: Stat[];               // header line during the hold: Last still = the PREVIOUS turn
  darts: string[];
  popup: TurnText;            // 'Score 45' / 'Hits 2' (normal), 'Bust' (penalty) ...
};
export type PlayModel = {
  title: string; subtitle: string;
  current: PlayerRef;
  aim: Aim;                   // label kept for screen readers only, not shown
  meta: Stat[];
  turn: { darts: string[]; next: 0 | 1 | 2 | null };
  hint: Hint;
  others: StripPlayer[];
  board: BoardMark[] | null;
  pad: { kind: 'full' } | { kind: 'hitMiss' } | { kind: 'numberRings'; number: number };
  finishedTurn: FinishedTurn | null;
  finished: boolean;
};
```

- Produces in `events.ts`: `popupText(popup: TurnText, event: GameEvent | null): TurnText & { level?: 'beginner' | 'advanced'; highlight?: boolean }`. It decides what the info line shows during the hold:
  - With no event, it returns the popup.
  - A penalty, success or info event replaces the popup with the event's text and kind.
  - A highlight shows `"<text> · <score>"` when the popup is a `Score n` that differs from the highlight text: `Ton · 120`, but `180` stays plain. The highlight keeps its level.
  - A joined success and highlight ("Leg won, Ton checkout") shows as success.

**Per-game content** (the `–` is `DASH` from `format.ts`, shown before the first turn):

| Game | `aim.value` | `meta` | strip `value` / `stats` | `hint` | `board` | popup (normal) |
|---|---|---|---|---|---|---|
| X01 | remaining | `Avg`, `Last` | remaining / `Avg`, `Last` | "Needs a double" before double-in; route when a finish is possible | null | `Score n` |
| ATC | target label | `Rate`, `Last` (hits) | target / `Rate`, `Last`; finished: `Done` / `Rate`, `Darts n`, `done: true` | as today (final turns) | as today | `Hits n` |
| 121 | remaining | `Target n`, `Out w/p`, `Last` | remaining / `Out`, `Last` | with a limit, text `Darts left n`; route as X01 | null | `Score n` |
| Shanghai | round number | `Total`, `Rate`, `Last` | total / `Rate`, `Last` | `For a Shanghai: T3` (missing letters + the number, space-separated); `Final round` | as today | `Score n` |
| Halve-It | target label (`display` when text) | `Total`, `Rate`, `Last` | total / `Rate`, `Last` | `Safe`; `Final round` | null | `Score n` |

- **`Last` values:**
  - X01 and 121: the turn's score; a bust reads `Bust` with kind `penalty`; a checkout turn shows its score with kind `success`.
  - ATC: the hit count.
  - Shanghai: the points.
  - Halve-It: `+n`, or `Halved` with kind `penalty`.
- **The popup** of a bust or a halved turn is that word with kind `penalty`. Events still replace it via `popupText`.
- **121:**
  - `Out w/p` means rounds checked out / rounds played, counting only finished rounds.
  - The title becomes `121 · Round n` in multiplayer; solo keeps today's solo title and subtitle.
- **`Rate` and `Avg`** use `percent` and `average` from `format.ts`.

- [ ] **Step 1: Update the adapter tests first.** For each game, assert the table row above. Each game needs at least:
  - a model before any dart (meta `Last –`)
  - a model mid-turn (darts, next, hint)
  - a model right after a turn: `finishedTurn.meta` has the previous `Last` while `finishedTurn.player.stats` has the new one
  - the penalty case (X01 and 121 bust, Halve-It halved)

  Add `popupText` cases: none → popup; `Bust` penalty; `Ton` + `Score 120` → `Ton · 120` (highlight, beginner); `180` + `Score 180` → `180`; `Leg won, Ton checkout` → success.
- [ ] **Step 2:** Run `npx vitest run tests/domain/play`. Expected: FAIL.
- [ ] **Step 3:** Change `model.ts`, `turns.ts` (where it builds `lastTurnOf` and `finishedTurn`), the five adapters and `events.ts` to match.
- [ ] **Step 4:** Run `npx vitest run tests/domain/play`, then the full `npm test`, `npm run typecheck` and `npm run build`. Expected: PASS. Nothing in `src/ui` imports the model yet.
- [ ] **Step 5:** Commit `feat(play): model v2 for the mockup layout`.

### Task 2: Tokens, device settings and seconds format

**Files:**
- Modify: `src/ui/ds/tokens.css`, `src/ui/ds/motion.ts`, `src/domain/format.ts`
- Create: `src/storage/deviceSettings.ts`
- Tests: `tests/ui/ds/motion.test.ts`, `tests/ui/ds/tokens.test.ts`, `tests/storage/deviceSettings.test.ts`, `tests/domain/format.test.ts`

**Interfaces:**
- Produces:
  - `MOTION = { turnHold: 1500, message: 2500, transition: 500 }`.
  - `TIMING_STEPS = [150, 300, 500, 1000, 1500, 2000] as const` in `deviceSettings.ts`.
  - `type DeviceSettings = { turnHoldMs: number; switchMs: number }`.
  - `loadDeviceSettings(): DeviceSettings` and `saveDeviceSettings(s: DeviceSettings): void`, under localStorage key `darts.device`.
  - `seconds(ms: number): string` in `format.ts`.
- Tokens: `--ring-single`, `--ring-double`, `--ring-triple`, `--ring-miss`, each with an `--on-ring-…` text partner; `--miss` changes to `var(--board-black)`.

- [ ] **Step 1: Write the failing tests:**
  - Motion: the mirror test with the new values.
  - Tokens: the ring tokens exist.
  - Format: `seconds(150) === '0.15 s'`, `seconds(1500) === '1.5 s'`, `seconds(2000) === '2 s'`.
  - Device settings:
    - with nothing stored, it returns `{ turnHoldMs: 1500, switchMs: 500 }`
    - it round-trips a save
    - an invalid JSON or wrong type falls back to the defaults
    - a value off the scale (e.g. 1200) snaps to the nearest step (1000)
    - a storage error on save is swallowed, as in `playersCache.ts`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Ring text partners: dark on sisal, white on red/green, `--on-surface` on black. The Hit/Miss pad's Miss is now black; give it a 1px `--outline-var` ring so it shows on the dark surface (as in `play-others.html`).
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ds): play timings 1500/500, ring colours, device settings store`.

### Task 3: Header, darts and info line parts

**Files:**
- Create: `src/ui/ds/components/play/TurnHeader.tsx`, `TurnDarts.tsx`, `InfoLine.tsx`, `play.css`
- Test: `tests/ui/ds/play-parts.test.tsx`

**Interfaces:**
- Consumes `Aim`, `Stat`, `Hint`, `TurnText`, `PlayerRef` from `src/domain/play`.
- Produces:
  - `TurnHeader({ player, aim, meta, multiplayer, phase }: { player: PlayerRef; aim: Aim; meta: Stat[]; multiplayer: boolean; phase?: 'in' | 'out' })`:
    - the name and a won chip ("1 leg" / "2 legs"; 121 "1 round") only when `multiplayer`
    - `BigNumber` with `aria-label` = `aim.label`
    - the meta line as `label <b>value</b>`, with penalty/success colouring
  - `TurnDarts({ darts, next, holding }: { darts: string[]; next: 0 | 1 | 2 | null; holding: boolean })`:
    - 3 centred slots; an empty slot shows the dash
    - the next slot has a `--primary` outline and the same fill as the others
    - a `Miss` dart reads in `--on-var`
    - below them, the hold progress line, which fills over `--dur-turn-hold` while `holding`
  - `InfoLine({ hint, popup }: { hint: Hint | null; popup: (TurnText & { level?: 'beginner' | 'advanced'; highlight?: boolean }) | null })`:
    - a popup wins over the hint
    - the popup is a pill: normal = neutral (`Score` label in `--on-var`, the number bold); penalty = `--penalty`; success = `--success`; highlight advanced = `--highlight` fill; highlight beginner = gold outline only
    - the hint is the text, then the route chips
    - it is a live region; penalty uses `role="alert"`

Sizes come from `play-x01.html`: header 154px, darts 56px with 84×48 slots, info line, pill and route chips.

- [ ] **Step 1: Write the failing tests:**
  - the header hides the name and chip when solo
  - the meta renders `Avg 52.1`
  - the darts show `–` for the empty slots, and the next slot has the marker class
  - the hold line is present only while holding
  - `InfoLine` shows the popup over the hint, a route as chips, and `role="alert"` on a penalty
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Classes are prefixed `play-` (class-collision guard). Every size, weight and duration goes through tokens; add size tokens to `tokens.css` where none fits (e.g. `--play-slot-w`).
- [ ] **Step 4:** `npm test` (the guards included), `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ds): turn header, turn darts, info line`.

### Task 4: Strip tiles

**Files:**
- Create: `src/ui/ds/components/play/PlayStrip.tsx`, with its CSS in `play.css`
- Test: `tests/ui/ds/play-strip.test.tsx`

**Interfaces:**
- Consumes `StripPlayer`.
- Produces `PlayStrip({ players, onSelect, phase }: { players: StripPlayer[]; onSelect: (id: string) => void; phase?: 'idle' | 'switch' })`. It is a new part next to the old `PlayerStrip`, which the old screens still use until Task 14.

**Behaviour (spec §12 "Strip tiles"):**
- The tiles share the row width and never scroll.
- The first non-`done` tile carries the quiet "Next" tab: green text, surface fill, `--outline-var` border, no tile outline.
- **1–3 tiles:** name and won chip on top; below them, the value with the two stats stacked to its right.
- **4–5 tiles:** name, value and only the last stat; no won chip. Long names end in "…".
- `done` tiles never get "Next".
- Tapping a tile calls `onSelect` (it opens the player sheet).
- During `phase: 'switch'`: the first tile rises out, the others shift left, and the finished player's tile enters at the end. Motion over `--dur-transition`, copied from `play-x01.html`.

- [ ] **Step 1: Write the failing tests:**
  - "Next" is on the first tile only
  - with 4 players the tiles carry only the last stat and no chip
  - a `done` tile shows `Done` and no "Next"
  - a click calls `onSelect(id)`
  - no tile is wider than the row (the row has the `nowrap`/flex-basis classes; check the class names rather than layout in jsdom)
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ds): play strip tiles`.

### Task 5: Pads with ring colours

**Files:**
- Create: `src/ui/ds/components/play/DartPad.tsx`
- Modify:
  - `src/ui/ds/molecules/ModPills.tsx` (ring colours)
  - `src/ui/ds/components/DartInput.tsx` (Miss key black)
  - `src/ui/ds/components/HitMissPad.tsx` (Miss black)
  - `src/ui/ds/components/ShanghaiPad.tsx`, which becomes the 2×2 `numberRings` layout
- Test: `tests/ui/ds/dartPad.test.tsx`

**Interfaces:**
- Produces:

```ts
DartPad({ pad, onDart, onHit, onMiss, onRing, disabled }: {
  pad: PlayModel['pad']
  onDart: (d: Dart) => void          // full
  onHit: () => void; onMiss: () => void   // hitMiss
  onRing: (m: Multiplier) => void    // numberRings (0 = Miss)
  disabled?: boolean
})
```

**Look** (from `play-others.html`):
- `ModPills` options get a tint of their ring colour; the selected one is filled in full ring colour with its `--on-ring-…` text.
- Number keys stay neutral. Miss is `--ring-miss` with the 1px outline.
- `numberRings` is a 2×2 grid (`S3`, `D3`, `T3`, `Miss`, 72px keys), each tinted in its ring colour.

- [ ] **Step 1: Write the failing tests:**
  - each `pad.kind` renders its keys
  - `numberRings` for 3 renders `S3`, `D3`, `T3`, `Miss`, and `Miss` calls `onRing(0)`
  - the selected mod pill carries the ring class for its ring
  - `disabled` blocks every key
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Ring classes take their colours only from the ring tokens.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS. The old screens still render, now with the new colours.
- [ ] **Step 5:** Commit `feat(ds): dart pad with ring colours`.

### Task 6: `useTurnHold`

**Files:**
- Create: `src/ui/play/useTurnHold.ts`
- Test: `tests/ui/play/useTurnHold.test.tsx` (fake timers, `renderHook`)

**Interfaces:**
- Consumes `PlayModel`, `GameEvent`, `popupText` and `holdEvent` from `src/domain/play`.
- Produces:

```ts
type HoldView = {
  phase: 'idle' | 'hold' | 'switch'
  finished: FinishedTurn | null        // what the top shows during hold/switch
  popup: ReturnType<typeof popupText> | null
  afterMessage: GameEvent | null       // 'after' event shown for MOTION.message once idle
}
export type LastAction = { kind: 'dart' | 'undo' | 'load'; events: GameEvent[]; seq: number }
useTurnHold(model: PlayModel, lastAction: LastAction,
            timing: { holdMs: number; switchMs: number }): HoldView
```

**Rules (spec §6, with §12 timing):**
- **Start:** a hold starts only when `lastAction.kind === 'dart'` and `model.finishedTurn?.key` differs from the last key held.
- **Sequence:** `hold` for `holdMs` → `switch` for `switchMs` → `idle`.
  - With a game end, the hold runs with no `switch`, then goes `idle`, and the caller shows the result.
  - `afterMessage` appears when `idle` begins and clears after `MOTION.message`.
- **A new `seq` with kind `dart` during `hold` or `switch`:** jump to `idle` at once and start no new hold for the old key. A new hold starts if this dart finished a turn itself.
- **`undo` during `hold` or `switch`:** cancel, go to `idle`.
- **`load`:** never holds.
- **`switchMs` of 0 (reduced motion):** skip `switch`.

- [ ] **Step 1: Write the failing tests.** One test per rule above, using fake timers:
  - the hold lasts exactly `holdMs`
  - a dart during the hold → `idle` immediately
  - undo cancels the hold
  - load never holds
  - game end: no switch
  - the after-message timing
  - `switchMs` 0 skips the switch
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Clear timers on unmount.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): turn hold timing`.

### Task 7: `PlayScreen` template

**Files:**
- Create: `src/ui/ds/templates/PlayScreen.tsx`, with its CSS in `src/ui/ds/components/play/play.css`
- Test: `tests/ui/ds/playScreen.test.tsx`

**Interfaces:**
- Consumes Tasks 2–6.
- Produces:

```ts
PlayScreen({ model, lastAction, onDart, onHit, onMiss, onRing, onUndo, canUndo, onBack, onQuit,
             rulesText, onSelectPlayer, problem, onHoldDone }: {
  model: PlayModel; lastAction: LastAction; onDart/onHit/onMiss/onRing: as DartPad
  onUndo: () => void; canUndo: boolean; onBack: () => void; onQuit: () => void
  rulesText: string; onSelectPlayer: (id: string) => void
  problem: string | null               // e.g. "Could not save game on this device"
  onHoldDone?: () => void              // fires when a game-ending hold is over
})
```

**Layout, top to bottom:**
1. `TopBar` with ←, title and subtitle, info (opens `RulesSheet`), and Quit (danger text, `ConfirmSheet`, same texts as `GameLayout`).
2. `TurnHeader`.
3. `TurnDarts`.
4. `InfoLine`.
5. `PlayStrip`, only when `others.length > 0`.
6. Middle: the `Dartboard` when `model.board`, with `flex: 1; min-height: 0` and a 14px gap above it.
7. `DartPad`.
8. Undo (`Button` tonal, `icon="undo"`).

**Behaviour:**
- `problem` shows as a `Banner` under the bar.
- During `hold`/`switch`:
  - the header, darts and meta come from `holdView.finished`
  - the strip shows `[current's tile first as "Next" …]` relative to the finished player, i.e. `model.others` with the finished player's tile appended
  - the switch animation runs as in `play-x01.html`: the old header shrinks down and fades, the new one rises in
- **Timing:** `PlayScreen` reads `loadDeviceSettings()` on mount.
  - It sets `--dur-turn-hold` and `--dur-transition` as inline custom properties on its root, with `--dur-transition: 0ms` when `prefersReducedMotion()`.
  - It passes the same ms values to `useTurnHold`.
- The pad stays enabled during the hold (input never waits).
- **Accessibility:** the switch announces "Next: <name>" via a visually hidden live region.

- [ ] **Step 1: Write the failing tests** (fake timers, a hand-built `PlayModel` fixture per pad kind):
  - all zones render in order
  - solo: no strip
  - no board when `board` is null
  - the hold shows the finished player and the popup, then after hold + switch the new current player
  - Quit asks for confirmation
  - info opens the rules
  - the inline timing vars follow `darts.device` in localStorage
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ds): PlayScreen template`.

### Task 8: `useGameSession`

**Files:**
- Create: `src/ui/play/useGameSession.ts`, `src/ui/play/registry.ts`
- Test: `tests/ui/play/useGameSession.test.tsx`

**Interfaces:**
- Produces:

```ts
useGameSession(type: CurrentGame['type'], navigate: Navigate): null | {
  current: CurrentGame; model: PlayModel; lastAction: LastAction; nameOf: NameOf
  add(input: Dart | boolean | Multiplier): void     // dart / hit / ring, per game
  undo(): void; quit(): void; goHome(): void; playAgain(): void
  problem: string | null
}
```

- **Registry:** `registry[type]` holds `{ add, undo, toPayload, rulesText }`. Typing is the builder's choice (spec §10).
- **Behaviour:** it moves today's logic out of `X01Game.tsx` unchanged:
  - load (navigate home when no game of this type is current)
  - save on every change
  - quit with the `abandoned` payload (a game without darts is not kept)
  - `saveResult` exactly once; `playAgain` via `rematch`
  - the "Could not save game on this device" problem, which stays until a save succeeds
- **`lastAction`:** `{ kind: 'load' }` initially, `dart` after `add` with `events = eventsFor(before, after, nameOf)`, `undo` after `undo`. `seq` counts up.

- [ ] **Step 1: Write the failing tests** (X01 and ATC are enough for the registry shape):
  - load from storage
  - `add` saves and sets `lastAction.kind === 'dart'` with a `Bust` event on a bust
  - `undo` sets kind `undo`
  - `quit` with no darts enqueues nothing
  - a storage failure sets `problem`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): game session hook`.

### Task 9: Move X01

**Files:**
- Modify: `src/ui/screens/X01Game.tsx`, `tests/ui/x01.test.tsx`

**Behaviour:**
- `X01Game` becomes:
  - `useGameSession('x01')`
  - while playing (or holding the game-ending turn): `PlayScreen`
  - when finished and the hold is done: today's result block, unchanged until piece 3
  - `X01PlayerSheet` on tile tap
- The game-ending hold: `PlayScreen` stays until `onHoldDone`, then the result shows. A reload on a finished game shows the result at once. Undo on the result goes back to play without a hold.

- [ ] **Step 1:** Update `tests/ui/x01.test.tsx` selectors to the new parts. Keep every behaviour assertion: a dart registers, bust, leg won, undo, quit, result, save failure. Add:
  - after the 3rd dart, the popup shows `Score n` and the header shows the same player until the hold (1500 ms) and the switch (500 ms) have passed
  - a dart during the hold counts for the next player
- [ ] **Step 2:** Run `npx vitest run tests/ui/x01.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): X01 on PlayScreen`.

### Task 10: Move 121

Same pattern as Task 9, for `G121Game.tsx` and `tests/ui/g121.test.tsx`; the sheet is `G121PlayerSheet`. Tests to add or keep:
- the `Darts left n` hint with a limit
- the `Checkout` pop-up
- `No checkout` when the round ends without one
- solo has no strip

Delete `tests/ui/g121-layout.test.ts`; it is tied to the retired screen CSS. Commit `feat(play): 121 on PlayScreen`.

### Task 11: Move ATC

Same pattern as Task 9, for `AtcGame.tsx` and `tests/ui/atc.test.tsx`, using `HitMissPad` via `DartPad`. The in-game ATC table goes. Tests to add or keep:
- the `Hits n` pop-up
- the `Finished` event
- a finished player's tile shows `Done` and never "Next"

Delete `tests/ui/atc-layout.test.ts`. Commit `feat(play): ATC on PlayScreen`.

### Task 12: Move Shanghai

Same pattern as Task 9, for `ShanghaiGame.tsx` and `tests/ui/shanghai.test.tsx`. Tests to add or keep:
- the `For a Shanghai: T3` hint
- the `Shanghai` pop-up ends the game after the hold
- the 2×2 pad sends the right multiplier

Commit `feat(play): Shanghai on PlayScreen`.

### Task 13: Move Halve-It

Same pattern as Task 9, for `HalveItGame.tsx` and `tests/ui/halveIt.test.tsx`. The local `HalveItPlayerSheet` moves into `PlayerSheets.tsx`. Tests to add or keep:
- the `Safe` hint
- the `Halved` pop-up, with the header total already halved
- `Last Halved` in the strip
- no board

Delete `tests/ui/halveit-layout.test.ts`. Commit `feat(play): Halve-It on PlayScreen`.

### Task 14: Settings page

**Files:**
- Create: `src/ui/ds/atoms/Slider.tsx` (with its CSS in `atoms.css`), `src/ui/screens/Settings.tsx`
- Modify:
  - `src/ui/nav.ts`: add `{ name: 'settings' }`
  - `src/ui/App.tsx`: the route
  - `src/ui/screens/Home.tsx`: a gear `IconButton` in the top bar's action, labelled "Settings"; add a `settings` icon to `Icon.tsx` if missing
- Tests: `tests/ui/ds/atoms.test.tsx` (Slider), `tests/ui/settings.test.tsx`

**Interfaces:**
- Produces `Slider({ label, steps, value, onChange, format }: { label: string; steps: readonly number[]; value: number; onChange: (v: number) => void; format: (v: number) => string })`.
  - It is a native range input over the step indexes 0…n-1, so it snaps to the steps.
  - The label is on the left and the formatted value on the right.
  - `aria-valuetext` is the formatted value.
  - It meets the 48px touch target and has `:focus-visible`.

**The page:**
- `AppScreen` with a `TopBar` titled "Settings", ← back to Home.
- A section "Game", with two sliders:
  - "Pause after turn" (`turnHoldMs`)
  - "Switch speed" (`switchMs`)
- Both use `TIMING_STEPS` and the `seconds()` format, and autosave via `saveDeviceSettings` on change (no Save button).

- [ ] **Step 1: Write the failing tests:**
  - the Slider snaps to the steps and shows `1.5 s`
  - Settings loads the stored values
  - a change is saved to `darts.device`
  - Home's gear navigates to `settings`
  - ← goes home
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: device settings page with timing sliders`.

### Task 15: Retire, guard, document, verify

**Files:**
- **Delete:**
  - `GameLayout`, `Scoreboard`, `DartDots`, `StatusRow`, the old `PlayerStrip`, `CheckoutAim`
  - `Banner` tones `pass` and `checkout`
  - `src/ui/screens/{atcGame,g121Game,halveItGame,shanghaiGame}.css` (and `x01` if present)
  - their CSS and tests
  - Keep any part that is still imported, and say which.
- **Create:** guards in `tests/ui/ds/screens-guard.test.ts` (extend it):
  - game screens import no screen CSS
  - nothing imports `GameLayout` or `Scoreboard`
  - every `*Game.tsx` renders `PlayScreen`
- **Modify:** `docs/design/CONVENTIONS.md`:
  - the play parts in the parts list
  - the ring colours
  - the Settings page as the home of device settings

- [ ] **Step 1:** Write the guard tests. Run them; they should already pass once the deletions are done. Run them before deleting to see them catch the old imports.
- [ ] **Step 2:** Delete the retired parts. The dead-part report test must stay green.
- [ ] **Step 3:** `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS.
- [ ] **Step 4:** Playwright check at 390×844 against `npm run dev` (throwaway `.dev.vars`, never the real one), for each game:
  - one full turn with the hold and switch
  - a penalty (bust or halved) where the game has one
  - the game end, then the result
  - five players with long names (Review Focus 4)
  - Settings changed to 150/2000, then a turn

  Save the screenshots in `.playwright-mcp/` and list them in the report.
- [ ] **Step 5:** Commit `chore(ds): retire old game parts, guard PlayScreen`.
