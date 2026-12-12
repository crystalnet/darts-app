/**
 * The game-independent shape the Play screen renders. Each game type has an adapter
 * (`<game>ToPlayModel`) that turns its stored game into a PlayModel; the screen never
 * sees game rules. All text is already formatted.
 */

/** Same shape as the design system's Highlight. */
export type BoardMark = { n: number; ring: 'S' | 'D' | 'T' | 'all'; tag?: number };
/** The big number the current player aims at (remaining, target, ...). */
export type Aim = { value: string; label: string; size: 'huge' | 'display' };
export type Form = { label: string; value: string };
export type TurnText = { text: string; kind: 'normal' | 'penalty' | 'success' };
export type PlayerRef = { id: string; name: string; won?: number };
/** A player with their standing: what the strip shows for them (remaining, target, total, ...). */
export type StandingPlayer = PlayerRef & { value: string };
export type StripPlayer = StandingPlayer & { lastTurn: TurnText | null };
/** A just-completed turn, shown briefly while the next player is up. */
export type FinishedTurn = {
  key: string;
  /** `value` is the player's standing after this turn. */
  player: StandingPlayer;
  aim: Aim;
  form: Form | null;
  darts: string[];
  total: TurnText;
};

export type PlayModel = {
  title: string;
  subtitle: string;
  current: StandingPlayer;
  aim: Aim;
  form: Form | null;
  reference: string | null;
  turn: { darts: string[]; next: 0 | 1 | 2 | null; total: string | null; roundDartsLeft: number | null };
  lastTurn: TurnText | null;
  others: StripPlayer[];
  aimSlot: { board: BoardMark[] | null; help: string | null };
  pad: { kind: 'full' } | { kind: 'hitMiss' } | { kind: 'numberRings'; number: number };
  finishedTurn: FinishedTurn | null;
  finished: boolean;
};

export type NameOf = (id: string) => string;
