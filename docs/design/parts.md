# Parts list

Every reusable part of the design system, by level. A screen composes these; anything else is a one-off and not allowed (`CONVENTIONS.md`).
**Level** says how big a part is (atomic design); **scope** says who may use it: *shared* (any screen) or *play* (only the play screen, in `ds/components/play/`).
**Built in** is the piece that adds or changes it. A part is built when the first screen uses it, never ahead (the dead-part guard).

Status 2026-12-15, from the IA (`information-architecture.md`, items `I…`) and an audit of the current screens.

## Atoms: one piece

| Part | Shows | IA | Status | Built in |
|---|---|---|---|---|
| `Stat` | `Avg 52.1`: short label, bold value; tones normal / penalty / success | I11, I12, I14, I17, I18, I23, I30, I37 | new (built by hand 6× today) | 2 |
| `Pill` | short status text; tones neutral, penalty, success, highlight, highlight-outline, info | I21, I24, I34, I38; "Me", "Next", "1 leg" | `Badge` extended with the event tones | 2 |
| `DartLabel` | `T20`, `S5`, `Bull`, `Miss` | I6, I7, I22, I32 | `DartChip`, moves from molecules | 2 |
| `DartSlot` | one dart of the turn: empty (dash) / next (outline) / filled | I7 | new | 2 (play) |
| `ProgressLine` | thin line filling over a duration | hold | new | 2 |
| `Key` | pad key, neutral or in a ring colour | pads | new (each pad builds its own) | 2 |
| `Slider` | snaps to given steps | I40 | new | 2 |
| `BigNumber` | the big figure | I5, I24 | exists | – |
| `Button`, `IconButton`, `Icon`, `TextInput`, `SwitchVisual`, `SectionHeading` | | | exist | – |
| `Banner`, `EmptyNote` | a message; an empty or loading note | I28, I29 | exist, move from molecules | 3 |
| `Comparison` | `+3.2` against your usual, up/down | I15, I16, I25 | new | 4 |

## Molecules: a few atoms together

| Part | Shows | IA | Status | Built in |
|---|---|---|---|---|
| `StatLine` | `Avg 52.1 · Last 60` (Stats in a row) | header, tiles, list meta, Resume | new | 2 |
| `PlayerTile` | name (+ won Pill), value, StatLine; density by count; Next tab; done | I3, I4, I11, I12, I17 | new (the head is built 5× today) | 2 |
| `CheckoutRoute` | DartLabels in a row | I6, I30 "Best checkout" | replaces `CheckoutAim` | 2 |
| `RingSelector` | Single / Double / Triple in ring colours | pads | `ModPills`, becomes a `Segmented` variant | 2 |
| `SliderRow` | label, Slider, formatted value | I40, later I1 | new | 2 |
| `TurnRow` | a turn's DartLabels, then total or Pill | I22 | new (each sheet builds its own) | 3 |
| `StatGrid` | StatTiles in a grid | I23, I30, I37 | new (screen CSS 6× today) | 3 |
| `StatTile` | label, big value, best mark | I23, I30 | exists | – |
| `Segmented`, `SettingRow`, `Field`, `TopBar` | | | exist | – |
| `ListRow` / `PlayerRow` | list rows | I33, I34 | exist, overlap: merge | 5 |

## Components: assemblies

- **Shared:** `NumberPad` (today `DartInput`), `Dartboard`, `PlayerSheet` (one wrapper; today spread over 3 places, piece 3), `ResultPanel` (piece 3), `DataTable`, `Chart`, `Sheet`, `ConfirmSheet`, `RulesSheet`, `GameCard`, `ResumeCard`, `BottomNav`.
- **Play:** `TurnHeader`, `TurnDarts`, `InfoLine`, `PlayStrip`, `DartPad` (number / hit-miss / Shanghai rings).
- **Retired in piece 2:** `Scoreboard`, `PlayerStrip`, `DartDots`, `StatusRow`, `CheckoutAim`, `GameLayout`.

## Templates

`AppScreen`, `SetupLayout`, `PlayScreen` (piece 2, replaces `GameLayout`).

## Known inconsistencies the parts remove

- Average via `toFixed(1)` in places, `average()` elsewhere; "Avg" vs "3-dart avg"; percent with and without a decimal; hand-built plurals instead of `count()`. Parts take formatted values from `src/domain/format.ts` only.
- ATC finished as "✓", "Done" and "Finished": `Done` in tiles, "Finished" as the event.
- Bust as a red banner in capitals, a neutral badge and plain text: always `Pill` penalty "Bust".
- Winner shown per game differently on the result: settled in piece 3.
