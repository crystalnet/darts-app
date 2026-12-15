# Board-order dart input

**Today:** X01, 121 and Halve-It use the number grid (1–20 in reading order, 25/Bull/Miss below, Single/Double/Triple row above). It stays the default.
**Idea:** an alternative input laid out like the board, so neighbouring fields are neighbouring keys (aim 20, hit 1 or 5: the key is right next to it).
**Setting:** "Dart input: Grid / Board", in Settings, remembered on the device.

## Options considered (2026-12-15)
- **Number ring:** 20 keys in a circle in board order, 25/Bull in the centre, S/D/T row above, Miss outside. Keys come out about 44 px on a 390 px phone (below the 48 px minimum), and the ring is about 70 px taller than the grid; fine in X01/Halve-It, whose middle zone is empty.
- **Tap a drawn board:** triple/double rings too thin to hit on a phone; usually needs two taps (number, then ring).
- Rejected: a grid in board order (breaks at every row end, so it reads neither way).

## Open questions
- Ring or drawn board, or both? Mock up and test on a phone first.
- Does it also apply to Shanghai's S/D/T/Miss pad? (Probably not: only one number per round.)
