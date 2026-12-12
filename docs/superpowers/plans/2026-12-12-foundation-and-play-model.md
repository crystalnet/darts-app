# Foundation and play model implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build piece 1 (tokens, format module, dead parts out, guards) and the logic half of piece 2 (play model, five adapters, events). Nothing changes on screen yet.

**Architecture:**
- Piece 1 tightens the design system's tokens and guard tests.
- Piece 2's logic is pure domain code under `src/domain/play/`:
  - one `PlayModel` type
  - one adapter per game: `toPlayModel(game, nameOf)`
  - `eventsFor(before, after, nameOf)`
- The visible half (parts, `PlayScreen`, moving the games) gets its own plan after Konsti approves the mockups (spec §9, hard stop).

**Tech Stack:** TypeScript, React 18, Vite, Vitest, plain CSS with custom properties.

**Spec:** `docs/superpowers/specs/2026-12-12-play-screen-design.md`, which builds on `docs/superpowers/specs/2026-12-11-ui-revamp-design.md` and `docs/design/information-architecture.md`.

## Global Constraints

- **UI rules:**
  - UI follows `docs/design/CONVENTIONS.md`.
  - Guard tests in `tests/ui/ds/` are never weakened to make a change pass.
  - No hex colours outside `src/ui/ds/tokens.css`.
- **Domain code:**
  - `src/domain/` stays free of React and of `src/ui` imports.
  - Rules are pure functions, and the test is written first.
- **Words** (IA §6):
  - Remaining, Average, Hit rate, Checkouts (n of N), Target, Bust, Halved, Checkout, No checkout, Next, Leg won.
  - Sentence case, except proper names and abbreviations.
- **Token values (spec §3):**
  - Motion: `--dur-turn-hold: 2000ms`, `--dur-message: 2500ms`, `--dur-transition: 300ms`.
  - Weights: `--fw-regular: 400`, `--fw-medium: 500`, `--fw-bold: 700`, `--fw-heavy: 800`.
- **Reduced motion:** only `--dur-transition` (and the existing `--dur-quick/medium/emph`) go to 0. Hold and message times stay.
- **Commands:** `npm test`, `npm run typecheck`, `npm run build`. All must pass at the end of every task.
- **Commits:** end each commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit after each task, never push. Work on a branch `ui-revamp-foundation`, not on main.
- **File size:** keep files under 300 lines.

## Review Focus

- **Reloading a game whose last dart ended a turn.** The adapter must still return `finishedTurn` (spec §6). The test is in Task 7.
- **An ATC turn that ends early.** A player who finishes on dart 1 or 2 has a complete turn of fewer than 3 darts. `finishedTurn.darts` has 1–2 entries, and the event is "Finished". The test is in Task 9.
- **A 121 round that ends on another player's checkout.** The current player's `lastTurn` is their own last turn, not the winner's. The event is "Checkout" by the winner, then "Ben starts round 2". The test is in Tasks 8 and 12.
- **X01 before double in.** The aim label is "Needs a double", the turn total stays 0, and no checkout route shows. The test is in Task 7.
- **Undo after a finished game.** The model goes back to play with `finished: false`, and `finishedTurn` is null, because the last throw no longer ends a turn. The test is in Task 7 (undo case) and Task 12 (`eventsFor` returns `[]` when `after` has fewer throws).

---

## Piece 1: foundation

### Task 1: Colour, weight and motion tokens

**Files:**
- Modify: `src/ui/ds/tokens.css`, `src/ui/ds/base.css`
- Modify: every CSS file using `var(--bust)` (find with grep)
- Create: `src/ui/ds/motion.ts`
- Test: `tests/ui/ds/tokens.test.ts`, `tests/ui/ds/motion.test.ts`

**Interfaces:**
- Produces:
  - CSS roles `--success`, `--on-success`, `--penalty`, `--on-penalty`, `--highlight`, `--on-highlight`, `--info`
  - `--fw-*` and the new `--dur-*`
  - `export const MOTION = { turnHold: 2000, message: 2500, transition: 300 } as const` in `motion.ts`
  - `export function prefersReducedMotion(): boolean` in `motion.ts`

- [ ] **Step 1: Write failing tests.**
  - In `tokens.test.ts`, add `it('defines the event roles, weights and play timings')`. It asserts that `tokens.css` defines `--success --on-success --penalty --on-penalty --highlight --on-highlight --info --fw-regular --fw-medium --fw-bold --fw-heavy --dur-turn-hold --dur-message --dur-transition`, and that `--bust` is no longer defined.
  - Add `it('reduced motion zeroes transitions only')`. It asserts that the `prefers-reduced-motion` block in `base.css` sets `--dur-transition: 0ms` and mentions neither `--dur-turn-hold` nor `--dur-message`.
  - New `motion.test.ts`, `it('mirrors tokens.css')`: parse `--dur-turn-hold`, `--dur-message` and `--dur-transition` from `tokens.css` (strip `ms`). Expect `{ turnHold, message, transition }` to equal `MOTION`.
- [ ] **Step 2:** Run `npx vitest run tests/ui/ds/tokens.test.ts tests/ui/ds/motion.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Layer-1 raws: add `--c-gold: #f2c14e`, `--c-on-gold: #3d2e00` and `--c-board-black: #000000`.
  - Roles:
    - `--success: var(--c-primary)`, `--on-success: var(--c-on-primary)`
    - `--penalty: var(--c-error)`, `--on-penalty: var(--c-on-error)`
    - `--highlight: var(--c-gold)`, `--on-highlight: var(--c-on-gold)`
    - `--info: var(--c-on-var)`
  - Replace `--bust` with `--penalty` in tokens and in every use.
  - Add the weights and durations. Add `--dur-transition: 0ms` to the reduced-motion block in `base.css`.
  - `motion.ts`: the `MOTION` constant, plus `prefersReducedMotion()` via `matchMedia('(prefers-reduced-motion: reduce)')`, returning false when `matchMedia` is missing.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ds): event colour roles, weight and play timing tokens`.

### Task 2: Type, motion and colour guards

**Files:**
- Create: `tests/ui/ds/type-motion-colour.test.ts`
- Modify: every CSS file under `src/ui` with a raw `font-weight` (about 20 places: `atoms.css`, `molecules.css`, `layouts.css`, `sheet.css`, `result.css`, `playerStats.css`, `dartboard.css`, the four game CSS files), raw `font-size`, raw `transition`/`animation` durations, or a colour keyword (`dartboard.css` `black`)

- [ ] **Step 1: Write failing tests.** Reuse the `cssFiles` / `files` reader pattern from `tokens.test.ts`. `tokens.css` and `base.css` are exempt.
  - `it('font-weight only via --fw-*')`: every `font-weight:` value is `var(--fw-…)`.
  - `it('font-size only via --fs-*')`: every `font-size:` value is `var(--fs-…)`, or `inherit`.
  - `it('durations only via --dur-*')`: no `\d+m?s` inside `transition`, `animation` or `*-duration` values.
  - `it('no colour keywords')`: no named colour in colour-taking properties (`color`, `background*`, `border*`, `fill`, `stroke`, `outline*`, `box-shadow`). Allowed: `transparent`, `currentColor`, `inherit`, `none`.
- [ ] **Step 2:** Run `npx vitest run tests/ui/ds/type-motion-colour.test.ts`. Expected: FAIL, listing the files.
- [ ] **Step 3: Implement.** Replace the raw weights with the matching `--fw-*`: 500 → medium, 700 → bold, 800 → heavy. Replace `black` in `dartboard.css` with `var(--c-board-black)` through a role `--board-black` (add it in layer 2). Fix anything else the test lists.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `test(ds): guard type, motion and colour tokens`.

### Task 3: Focus ring on every tappable class

**Files:**
- Create: `tests/ui/ds/focus-visible.test.ts`
- Modify: the CSS files that own the missing classes (expected: `data.css` for `.dartkey` and `.hitmiss__btn`, `playerStrip.css`, `data.css`/DataTable rows if they are buttons, `GameCard`, `ResumeCard`, `BottomNav`)

- [ ] **Step 1: Write the failing test** `it('every class on a <button> has a :focus-visible rule')`.
  - Scan `src/ui/**/*.tsx` for `<button` elements.
  - Take the first class of their `className` (a string literal, or the first word of a template literal).
  - Assert that some CSS file under `src/ui` contains `.<class>:focus-visible`.
  - Also cover the `ds` atoms that render buttons through props (`ds-btn`, `icon-btn`), which pass already.
- [ ] **Step 2:** Run it. Expected: FAIL, listing the classes.
- [ ] **Step 3: Implement.** Add the missing classes to a shared focus rule in the part's CSS. Use the same outline as `atoms.css` lines 19–21.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `fix(ds): focus ring on every tappable part`.

### Task 4: `format` module

**Files:**
- Create: `src/domain/format.ts`
- Test: `tests/domain/format.test.ts`
- Modify: `src/ui/result.ts` (`resultHeadline` becomes a re-export of `winnerHeadline`), `src/ui/screens/stats/format.ts` (re-export from the domain module, or delete it and update importers)

**Interfaces:**
- Produces:
  - `average(n: number | null): string`
  - `percent(r: number | null): string`
  - `count(n: number, one: string, many?: string): string`
  - `nameList(names: string[]): string`
  - `winnerHeadline(names: string[]): string`
  - `atcTargetLabel(t: number | null): string`
  - `export { targetLabel as halveItTargetLabel } from './halveIt'`

- [ ] **Step 1: Write failing tests.**
  - `average(42.345)` → `'42.3'`; `average(null)` → `'–'`
  - `percent(0.425)` → `'43%'`; `percent(null)` → `'–'`
  - `count(1,'dart')` → `'1 dart'`; `count(6,'dart')` → `'6 darts'`; `count(2,'hit')` → `'2 hits'`
  - `nameList(['Anna'])` → `'Anna'`; `nameList(['Anna','Ben'])` → `'Anna and Ben'`; `nameList(['A','B','C'])` → `'A, B and C'`
  - `winnerHeadline([])` → `'Game over'`; `winnerHeadline(['Anna'])` → `'Anna wins'`; `winnerHeadline(['Anna','Ben'])` → `'Anna and Ben tie'`
  - `atcTargetLabel(25)` → `'Bull'`; `atcTargetLabel(7)` → `'7'`; `atcTargetLabel(null)` → `'Finished'`
- [ ] **Step 2:** Run `npx vitest run tests/domain/format.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Point `resultHeadline` and the stats format helpers at the domain module, so existing callers keep working.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(domain): format module`.

### Task 5: Dead-part report and removals

**Files:**
- Create: `tests/ui/ds/dead-parts.test.ts`
- Modify: `src/ui/ds/atoms/Switch.tsx`, `src/ui/ds/atoms/index.ts`, `src/ui/ds/atoms/Button.tsx` + `atoms.css` (`outlined`, `size="l"`), `src/ui/screens/AboutSheet.tsx`, `src/ui/ds/tokens.css` (`--z-toast`, `--sp-6`), `src/ui/ds/atoms/Icon.tsx` (`close`, `sync` if unused)

- [ ] **Step 1: Write the failing test.**
  - `it('every exported ds part is imported outside ds/')`: for each named export in `src/ui/ds/**/*.tsx`, at least one file outside `src/ui/ds/` and `tests/` imports it, or another ds file that is itself used imports it.
  - `it('every Button variant and size is used')`
  - `it('every icon name is used')`
  - `it('every token is used')`: each `--name` defined in `tokens.css` appears as `var(--name)` somewhere else. Layer-1 `--c-*` counts as used through its role.
- [ ] **Step 2:** Run it. Expected: FAIL, listing at least `Switch`, `outlined`, `l`, `--z-toast`, `--sp-6`.
  - Keep two parts on an allow-list in the test with a reason, because piece 2 retires them: `GameLayout` and `Scoreboard`.
- [ ] **Step 3: Implement.**
  - AboutSheet: drop `size="l"`.
  - Remove the `Switch` button (keep `SwitchVisual`), the `outlined` variant, the `l` size, the unused tokens, and the unused icons.
  - Delete anything else the report lists, unless a later task in this plan uses it.
- [ ] **Step 4:** Run `npm test && npm run typecheck && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `refactor(ds): remove dead parts, guard against new ones`.

### Task 6: Conventions update for piece 1

**Files:** Modify `docs/design/CONVENTIONS.md`.

- [ ] **Step 1: Add the tokens.**
  - Under Rules, add a line on the event colour roles: success, penalty (Bust and Halved), highlight, info; `--error` only for problems.
  - Add a "Type and motion" line: weights only via `--fw-*`; durations only via `--dur-*`; holds survive reduced motion.
- [ ] **Step 2:** Run `npm test` to check nothing broke, then commit `docs(design): tokens for events, type and motion`.

---

## Piece 2, logic: play model, adapters, events

### Task 7: Play model types, turn helper and the X01 adapter

**Files:**
- Create: `src/domain/play/model.ts`, `src/domain/play/turns.ts`, `src/domain/play/x01.ts`
- Test: `tests/domain/play/turns.test.ts`, `tests/domain/play/x01.test.ts`

**Interfaces:**
- Produces, in `model.ts`:

```ts
export type BoardMark = { n: number; ring: 'S' | 'D' | 'T' | 'all'; tag?: number } // same shape as ds Highlight
export type Aim = { value: string; label: string; size: 'huge' | 'display' }
export type Form = { label: string; value: string }
export type TurnText = { text: string; kind: 'normal' | 'penalty' | 'success' }
export type PlayerRef = { id: string; name: string; won?: number }
export type StripPlayer = PlayerRef & { value: string; lastTurn: TurnText | null }
export type FinishedTurn = { key: string; player: PlayerRef; aim: Aim; form: Form | null;
                             darts: string[]; total: TurnText }
export type PlayModel = {
  title: string; subtitle: string
  current: PlayerRef
  aim: Aim
  form: Form | null
  reference: string | null
  turn: { darts: string[]; next: 0 | 1 | 2 | null; total: string | null; roundDartsLeft: number | null }
  lastTurn: TurnText | null
  others: StripPlayer[]
  aimSlot: { board: BoardMark[] | null; help: string | null }
  pad: { kind: 'full' } | { kind: 'hitMiss' } | { kind: 'numberRings'; number: number }
  finishedTurn: FinishedTurn | null
  finished: boolean
}
export type NameOf = (id: string) => string
```

- Produces, in `turns.ts`:
  - `throwOrder(playerIds: string[], current: string, last?: (id: string) => boolean): string[]`: the others in seating order after `current`; ids for which `last(id)` is true go to the end.
  - `export function x01ToPlayModel(g: X01Game, nameOf: NameOf): PlayModel`

- [ ] **Step 1: Write failing tests for `throwOrder`.**
  - `throwOrder(['a','b','c','d'],'c')` → `['d','a','b']`
  - `throwOrder(['a','b'],'a')` → `['b']`
  - `throwOrder(['a'],'a')` → `[]`
  - `throwOrder(['a','b','c'],'a', id => id==='b')` → `['c','b']`
- [ ] **Step 2: Write failing X01 adapter tests.** Reuse the helpers in `tests/domain/x01.test.ts` (`S`, `D`, `T`, `MISS`, `game`, `play`). Players `a`, `b`; `nameOf = id => id.toUpperCase()`.
  - **Fresh 501 game:**
    - `aim` = `{ value: '501', label: 'Remaining', size: 'huge' }`
    - `turn` = `{ darts: [], next: 0, total: null, roundDartsLeft: null }`
    - `lastTurn` null, `finishedTurn` null
    - `others` = `[{ id: 'b', name: 'B', value: '501', lastTurn: null }]`
    - `form` = `{ label: 'Average', value: '–' }`
    - `pad.kind` = `'full'`
    - `aimSlot` = `{ board: null, help: null }`
    - `title` = `'501'`, `subtitle` = `'Double out'`
  - **After T20 T20 T20 by a:**
    - `current.id` = `'b'`
    - `finishedTurn.player.id` = `'a'`, `finishedTurn.darts` = `['T20','T20','T20']`, `finishedTurn.total` = `{ text: '180', kind: 'normal' }`, `finishedTurn.aim.value` = `'321'`, `finishedTurn.form` = `{ label: 'Average', value: '180.0' }`
    - `others[0].lastTurn` = `{ text: '180', kind: 'normal' }`
  - **Same game, then 1 dart by b (S5):**
    - `turn.darts` = `['5']`, `turn.next` = 1, `turn.total` = `'5'`
    - `finishedTurn` null
  - **Bust:** 301 start, a scores down to 40 over turns, then throws `T20`.
    - `finishedTurn.total` = `{ text: 'Bust', kind: 'penalty' }`, `finishedTurn.aim.value` = `'40'`
    - when it is a's turn again, a's `lastTurn` = `{ text: 'Bust', kind: 'penalty' }`
  - **Leg won:** `legsToWin: 2`.
    - The checkout turn's `finishedTurn.total` = `{ text: 'Leg won', kind: 'success' }`
    - `current.won` and `others[].won` carry the legs won
    - `title` = `'501 · Leg 2'`
  - **Double in**, `doubleIn: true`, fresh:
    - `aim.label` = `'Needs a double'`
    - after `S20`, `turn.total` = `'0'`
    - `aimSlot.board` null
  - **Checkout route:** a at 40 with 3 darts left.
    - `aimSlot.help` = `'D20'`, `aimSlot.board` = `[{ n: 20, ring: 'D', tag: 1 }]`
    - at 100 with 2 darts left: help `'T20 D20'`
  - **Reload:** the model built from the stored game after a's 3rd dart still has `finishedTurn.player.id === 'a'`. The adapter is pure, so this is the same call. Assert it explicitly, with a comment pointing at Review Focus.
  - **Undo:** `x01ToPlayModel(undoX01(g))` after the 3rd dart has `current.id === 'a'`, `turn.darts.length === 2`, `finishedTurn` null.
  - **Finished game:** `finished` true, and `finishedTurn` is the winning turn.
- [ ] **Step 3:** Run `npx vitest run tests/domain/play`. Expected: FAIL.
- [ ] **Step 4: Implement.**
  - A turn ended when `throws.length > 0 && (view.finished || view.dartNo === 1)`.
  - Group throws into turns by `(leg, playerId, turn)`.
  - Use `x01PlayerDetails` for averages.
  - Use `suggestCheckout(remaining, dartsLeft, doubleOut)` only when `remaining <= 170` and the player has doubled in.
  - Use `x01Title` / `x01RulesSummary` for title and subtitle, and the `format` module for numbers.
  - `key` = `` `${leg}:${playerId}:${turn}` ``.
  - `won` is only present when `legsToWin > 1`.
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(play): play model and X01 adapter`.

### Task 8: 121 adapter

**Files:** Create `src/domain/play/g121.ts`; Test `tests/domain/play/g121.test.ts`.
**Interfaces:**
- Consumes: Task 7 types and `throwOrder`.
- Produces: `g121ToPlayModel(g: G121Game, nameOf: NameOf): PlayModel`.

- [ ] **Step 1: Write failing tests** (helpers as in `tests/domain/game121.test.ts`).
  - **Fresh 2-player game, 9-dart limit:**
    - `aim` = `{ value: '121', label: 'Remaining', size: 'huge' }`
    - `title` = `'121 · Round 1'`, `subtitle` = `'9 darts · Double out'`
    - `turn.roundDartsLeft` = 9
    - `form` = `{ label: 'Checkouts', value: '–' }`
    - `others[0].won` = 0
  - **Solo, 5 rounds:** `title` = `'121'`, `subtitle` = `'Round 1 of 5 · No dart limit · Double out'` [the round moves into the subtitle, spec §4], `others` = [], `roundDartsLeft` null.
  - **After a checks out in round 1 on their first turn:**
    - `finishedTurn.total` = `{ text: 'Checkout', kind: 'success' }`
    - new model `title` = `'121 · Round 2'`, aim value `'122'`
    - `form` for a = `{ label: 'Checkouts', value: '1 of 1' }`
  - **Round ends on b's checkout:** when a is current again, a's `lastTurn` is a's own last turn (e.g. `'45'`), not "Checkout" (Review Focus).
  - **Bust:** `finishedTurn.total` = `{ text: 'Bust', kind: 'penalty' }`, and the aim after = the score at the turn's start.
  - **Dart limit:** with limit 9 after 7 darts in the round, `roundDartsLeft` = 2, and the checkout route uses `min(darts left in turn, 2)` darts.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Turn key `` `${round}:${playerId}:${turn}` ``. Turn-ended rule as in Task 7.
  - "Checkouts n of N": N = rounds finished in which the player threw.
  - Use `g121PlayerDetail` where it helps.
  - Change `g121Title` in `rules.ts` only if a test needs it. Otherwise build the solo subtitle in the adapter.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): 121 adapter`.

### Task 9: ATC adapter

**Files:** Create `src/domain/play/atc.ts`; Test `tests/domain/play/atc.test.ts`.
**Interfaces:** Produces `atcToPlayModel(g: AtcGame, nameOf: NameOf): PlayModel`.

- [ ] **Step 1: Write failing tests.**
  - **Fresh, ring any, 2 players:**
    - `aim` = `{ value: '1', label: 'Target', size: 'huge' }`
    - `aimSlot.board` = `[{ n: 1, ring: 'all' }]`
    - `pad.kind` = `'hitMiss'`
    - `form` = `{ label: 'Hit rate', value: '–' }`
    - `title` = `'Around the Clock'`
    - `turn.darts` entries are `'Hit'` / `'Miss'`
  - **Ring double:** board `[{ n: 1, ring: 'D' }]`. **Ring triple, target 25:** board `[{ n: 25, ring: 'all' }]`, aim `{ value: 'Bull', size: 'display' }`.
  - **After hit, hit, miss by a:**
    - `finishedTurn.total` = `{ text: '2 hits', kind: 'normal' }`
    - a's form = `'67%'`
  - **Early finish:** a finishes on dart 1 of a turn (Review Focus).
    - `finishedTurn.darts` = `['Hit']`, `finishedTurn.total` = `{ text: 'Finished', kind: 'success' }`
    - b's model `aimSlot.help` = `'A finished in N darts. Final turn'`
    - a's strip tile has `value: 'Finished'` and sits last in `others` for every other current player
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Turn key `` `${playerId}:${turn}` `` from `AtcThrow.turn`.
  - Board marks follow the logic in today's `AtcGame.tsx` lines 158–166.
  - Hit rate = hits ÷ darts.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): ATC adapter`.

### Task 10: Shanghai adapter

**Files:** Create `src/domain/play/shanghai.ts`; Test `tests/domain/play/shanghai.test.ts`.
**Interfaces:** Produces `shanghaiToPlayModel(g: ShanghaiGame, nameOf: NameOf): PlayModel`.

- [ ] **Step 1: Write failing tests.**
  - **Fresh, 7 rounds:**
    - `aim` = `{ value: '1', label: 'Target', size: 'huge' }`
    - `pad` = `{ kind: 'numberRings', number: 1 }`
    - `aimSlot.board` = `[{ n: 1, ring: 'all' }]`, `aimSlot.help` null
    - `title` = `'Shanghai · Round 1'`
  - **Dart labels:** after S, T: `turn.darts` = `['S','T']`, `turn.total` = `'4'`, `aimSlot.help` = `'For a Shanghai: D'` [call, spec §4].
  - After a Miss as the 1st dart, a Shanghai is still possible: help = `'For a Shanghai: S, D, T'`. After S, S, help is null, because no Shanghai is possible.
  - **Final round** (round 7 of 7), no dart yet: `aimSlot.help` = `'Final round'`.
  - **Hit rate:** darts with multiplier > 0 ÷ darts.
  - **Shanghai turn:** `finishedTurn.total` = `{ text: 'Shanghai', kind: 'success' }`, `finished` true.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Turn key `` `${round}:${playerId}` ``.
  - The help line shows the missing letters only while `missing.length <= darts left`.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): Shanghai adapter`.

### Task 11: Halve-It adapter

**Files:** Create `src/domain/play/halveIt.ts`; Test `tests/domain/play/halveIt.test.ts`.
**Interfaces:** Produces `halveItToPlayModel(g: HalveItGame, nameOf: NameOf): PlayModel`.

- [ ] **Step 1: Write failing tests.**
  - **Fresh, default targets:**
    - `aim` = `{ value: '20', label: 'Target', size: 'huge' }`
    - `pad.kind` = `'full'`
    - `title` = `'Halve-It · Round 1 of 8'` (whatever `halveItTitle(1)` returns; assert equality with it)
    - board `[{ n: 20, ring: 'all' }]`
  - **Round 3 (Any double):** aim `{ value: 'Any double', size: 'display' }`, board = every number's `D` plus `{ n: 25, ring: 'D' }`.
  - **Safe:** after `S20` in round 1, `aimSlot.help` = `'Safe'` and `turn.total` = `'20'`. After a miss only, help null.
  - **Halved:**
    - a turn with no target hit gives `finishedTurn.total` = `{ text: 'Halved', kind: 'penalty' }`
    - the strip `lastTurn` for that player is the same
    - a scoring turn gives `{ text: '+40', kind: 'normal' }`
  - **Final round, no dart yet:** help `'Final round'`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Turn key `` `${round}:${playerId}` ``.
  - Reuse `halveItPlayerDetail` turns, `hitsTarget` and `targetLabel`.
  - Board marks move here from `HalveItGame.tsx` `highlightsFor`. The screen keeps its own copy until the plan that moves the screens.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): Halve-It adapter`.

### Task 12: Events: penalty, success, info, follow-up

**Files:** Create `src/domain/play/events.ts`, `src/domain/play/index.ts` (exports `toPlayModel(c: CurrentGame, nameOf)` dispatching on `c.type`); Test `tests/domain/play/events.test.ts`.
**Interfaces:**
- Consumes: the adapters from Tasks 7–11. `CurrentGame` from `src/storage/localGame.ts` is a type import only, so the domain stays storage-free at runtime.
- Produces:

```ts
export type GameEvent = { kind: 'penalty' | 'success' | 'highlight' | 'info' | 'problem'; text: string;  // 'problem' is raised by the session (plan 2), never by eventsFor
  playerId: string | null; level?: 'beginner' | 'advanced'; when: 'hold' | 'after' }
export function eventsFor(before: CurrentGame, after: CurrentGame, nameOf: NameOf): GameEvent[]
export function holdEvent(events: GameEvent[]): GameEvent | null
export function toPlayModel(c: CurrentGame, nameOf: NameOf): PlayModel
```

- [ ] **Step 1: Write failing tests.**
  - `eventsFor` returns `[]` when `after` has fewer or the same number of throws (undo, reload).
  - **X01:**
    - bust → `{ kind: 'penalty', text: 'Bust', playerId: 'a', when: 'hold' }`
    - a leg won (`legsToWin: 2`) → `{ kind: 'success', text: 'Leg won', … }` plus `{ kind: 'info', text: 'B starts leg 2', playerId: 'b', when: 'after' }`
    - winning the game → `Leg won` only, no follow-up
  - **121:**
    - checkout → `Checkout` (success, hold) plus `'B starts round 2'` (after)
    - a round ending on the dart limit without a checkout → `{ kind: 'info', text: 'No checkout', when: 'hold' }` plus the follow-up
    - bust → `Bust`
  - **ATC:** a player completing → `{ kind: 'success', text: 'Finished' }`.
  - **Shanghai:** a Shanghai → `{ kind: 'success', text: 'Shanghai' }`.
  - **Halve-It:** halving → `{ kind: 'penalty', text: 'Halved' }`.
  - **`holdEvent`:**
    - picks penalty over success over highlight over info, among `when: 'hold'` events
    - a success plus a highlight gives the success with text `'Leg won, Ton checkout'`
    - `[]` gives null
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.** Compare the derived views of `before` and `after` (leg, round, `roundsWon`, `target`, `shanghaiBy`, `lastTurnHalved`, `isBust` of the last throw).
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): game events`.

### Task 13: Highlights (fixed levels)

**Files:** Modify `src/domain/play/events.ts` (or create `src/domain/play/highlights.ts` if `events.ts` passes 250 lines); Test `tests/domain/play/highlights.test.ts`.
**Interfaces:** Produces `highlightFor(before: CurrentGame, after: CurrentGame): GameEvent | null`, called from `eventsFor` when a turn ended.

- [ ] **Step 1: Write failing tests.** Expected `{ text, level }` for the turn just ended:
  - **X01:**
    - 100 → `('Ton', beginner)`; 139 → `('Ton', beginner)`
    - 140 → `('Ton 40', advanced)`; 180 → `('180', advanced)`
    - a 100+ checkout → `('Ton checkout', advanced)`
    - 99 → null; a bust turn of 120 points thrown → null
  - **121:** checkout on the player's 1st turn of the round → `('One-turn checkout', advanced)`; on the 2nd → `('Quick checkout', beginner)`; on the 3rd → null.
  - **ATC:**
    - 3 hits in one turn → `('3 in a row', beginner)` for ring any; `advanced` for ring double or triple
    - 2 hits and finished → null
  - **Shanghai:** 3 darts with multiplier > 0 → `('3 on target', beginner)`.
  - **Halve-It:** 3 darts on a number target → `('3 on target', beginner)`; on a double, triple or bull target → `advanced`.
  - **`eventsFor` integration:** a 100+ X01 checkout winning a leg yields both events, and `holdEvent` joins them as `'Leg won, Ton checkout'`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement** per the table in spec §5. One highlight per turn, the highest level.
- [ ] **Step 4:** Run `npm test && npm run typecheck && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(play): fixed highlights`.

---

## After this plan

**Hard stop.** Show Konsti the play-screen mockups (spec §9 step 2). Once he approves them, write the second plan: the parts (`TurnHeader`, `TurnDarts`, `EventLine`, `AimSlot`, `PlayerStrip` rotation, `DartPad`), `useTurnHold`, `PlayScreen`, `useGameSession`, moving the five games, and the retirements and guards in spec §7.
