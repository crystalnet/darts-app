# Design conventions

These are binding for every screen and component. Full reasoning: `docs/superpowers/specs/2026-12-09-v1.1-design-system-design.md`. Visual reference: `docs/design/m3-reference.html`.

## The system
- **Look:** Material 3 structure (dark), coloured with the dartboard: black, red `--board-red`, green `--board-green`, sisal `--sisal`.
- **Tokens:** every value lives in `src/ui/ds/tokens.css`. Raw values (`--c-*`) form layer 1; semantic roles (`--primary`, `--error`, `--hit`, `--miss` …) form layer 2. Components use **roles only**.
- **Building blocks** live in `src/ui/ds/`:
  - `atoms/` (buttons, inputs, icons …)
  - `molecules/` (top bar, segmented, pills …)
  - `components/` (sheets, dartboard, data table, dart input …)
  - `templates/` (AppScreen, SetupLayout, GameLayout)
- **Screens** (`src/ui/screens/`) compose `ds/` parts. They never build their own buttons, inputs, tables or colours.
- **Missing a part?** Add it to `ds/` at the right level and reuse it. Don't make a one-off in a screen.
- **Parts list:** `docs/design/parts.md` lists every part by level and scope (shared, or play-only in `ds/components/play/`) and the piece that builds it. Update it with every new or retired part.

## Rules
- **Icons are functions, images are identities.**
  - Icons go on actions only where they add meaning: Undo, back, close, edit, show password, bottom nav.
  - No icons on Hit/Miss (the colour says it), game cards or headings.
  - Games and headers get a photo: green duotone, from `public/img/games/`.
- **Event colours have roles.** `--success` (with `--on-success`), `--penalty` (Bust, Halved; with `--on-penalty`), `--highlight` (with `--on-highlight`), `--info`. `--error` only for problems, such as "Could not save" or a wrong password.
- **Selection = tonal fill.** No checkmarks.
- **No subtitles without real information.**
- **No redundancy.** Each piece of information appears once per screen. Show it twice only for a stated reason, and write the reason down where the screen is specced.
- **The aim board only where it helps:** ATC always shows the lit target. X01 and 121 show it only at checkout, with numbered markers. (Piece 2 changes this: X01 and 121 show no board, the checkout route sits under the darts; see the play-screen spec §12.)

## Screen zones: read at the top, look in the middle, act at the bottom
Every screen, not only the game screens, splits into three zones in this order:
- **Top: what you read.** Who and what this screen is about, and the main figures. On the play screen: bar, header, darts, the info line under the darts, the player strip.
- **Middle: extra information.** Helpful, not needed to act: the aim board, charts, detail lists. It takes the space that is left and is the first thing to shrink.
- **Bottom: what you do.** Close to the thumb: the input pad, the main action, Undo.

**Same thing, same place.** A part keeps its position on every screen and in every game, whatever the content around it. A tall middle (a board) must not push a top part (the strip) down; the middle absorbs the difference. An empty slot keeps its height.

## Words on screen
- **Short label, then the value:** `Avg 52.1`, `Last 60`, `Rate 71%`, `Score 45`, `Hits 2`, `Darts 39`. Same pattern in the header, the strip and pop-ups. No units the label already implies (`Last 3`, not `Last 3 hits`).
- **No label on the big number.** The screen makes clear what it is (remaining score, lit target).
- **Say it once and briefly.** Notes are a few words (`Final turn`); a fact another part already shows (a player's darts on their tile) is not repeated in the note.

## Symmetry and text
- **Prefer symmetry and symmetrical alignment.** Repeated items share one structure with reserved slots (empty slots keep their height, e.g. the "Next" badge slot), so names, values and sub lines sit on the same baselines. Centre-aligned content in cards; equal widths in rows.
- **Sentence case for all UI text:** first letter capital, rest lower case, except proper names and abbreviations (X01, ATC, T20/D12). Enforced by `tests/ui/ds/sentence-case.test.ts`.
- **Rules in the title:** a game's title carries its rule summary (`301 · Double out · Leg 1`, no chips); the info button next to it opens "How to play", text generated from the settings in `src/domain/rules.ts`.
- **One player strip** in every game (`PlayerStrip` today; `PlayStrip` of `PlayerTile`s from piece 2, see `parts.md`).

## Spacing
Four semantic tokens on the 4/8/12/16/24 scale. Use them for every `gap`, `padding`, `margin`:
- `--space-screen` (16px): the screen's side padding.
- `--space-section` (24px): between blocks (scoreboard to aim board to keys, heading to list).
- `--space-group` (12px): inside a block, e.g. between cards in a list.
- `--space-tight` (8px): key grids, chips, badges.
`--sp-1` (4px, hairline steps) only inside `ds/` CSS, never in screen CSS; `--sp-2..6` only inside `ds/atoms/`. No raw lengths of any unit, also not in `var()` fallbacks. Game frames separate bar, status, main and input with `--space-section`. The no-scroll rule wins over spacing; keys keep `--tap`.

## Type and motion
- Weights only via `--fw-regular/medium/bold/heavy`, sizes only via `--fs-*`, durations only via `--dur-*`, no CSS colour keywords.
- Play timings (`--dur-turn-hold` 2000ms, `--dur-message` 2500ms, `--dur-transition` 300ms; `motion.ts` mirrors them). Reduced motion zeroes transitions only; holds and messages stay.

## Information architecture
Main screen shows the main info (what's left, average if room). Details live one tap away in a sheet: tapping a player card (or a result row) opens `PlayerStatsSheet`, read-only; input is blocked while it is open.

## Placement: things are always where you expect them
| Action | Where | How |
|---|---|---|
| Back | top left | ← icon button |
| Quit a running game | top right | red text button → confirm sheet → saved as abandoned |
| ← in a game | top left | goes Home; the game stays resumable |
| Main action (Start, Play again, Log in) | bottom, full width | one per screen |
| Undo | directly below the input pad | tonal button with undo icon |
| Confirm before destroying | bottom sheet | never `window.confirm` |
| Save | only in edit sheets | everything else saves automatically |
| Bottom nav (Play · Stats · History) | bottom | only on Home, Stats and History |
| Selecting | — | 2–5 choices: segmented; many: list with search; several: rows with fill |

## Layout limits
- Tap sizes: 56 standard, 72 main action, 60 keys, 104 Hit/Miss (min 88 under squeeze).
- **No game screen scrolls with 6 players on 412×915.** If space runs out, shrink in this order: aim board, then compact player rows, then keys.

## How this is enforced
Tests fail the build when:
- a hex colour appears outside `tokens.css`
- a `var(--…)` is used that `tokens.css` doesn't define
- `window.confirm` or `alert` appears in `src/`
- a `gap`/`padding`/`margin` in `src/ui/**/*.css` uses a raw length instead of a spacing token
- a tappable class has no `:focus-visible` rule (`tests/ui/ds/focus-visible.test.ts`)
- a `ds/` part, variant, icon or token is unused (`tests/ui/ds/dead-parts.test.ts`)
- a screen in `src/ui/screens/` uses a raw `<button>`, `<input>`, `<select>`, `<table>`, an inline colour or size style, or imports CSS that isn't token-only

The component tests also pin the placement rules (Quit red + confirm, Undo after the input, no icons on Hit/Miss, no checkmarks on selection).
