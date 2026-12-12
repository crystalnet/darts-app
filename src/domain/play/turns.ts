import type { FinishedTurn, TurnText } from './model';

/**
 * The other players in throwing order: seating order after `current`, wrapping around.
 * Ids for which `last(id)` is true (e.g. already finished) go to the end.
 */
export function throwOrder(playerIds: string[], current: string, last?: (id: string) => boolean): string[] {
  const i = playerIds.indexOf(current);
  const others = [...playerIds.slice(i + 1), ...playerIds.slice(0, i)];
  if (!last) return others;
  return [...others.filter((id) => !last(id)), ...others.filter((id) => last(id))];
}

/** Split a throw list into runs of consecutive items sharing a key (one run = one turn). */
export function groupTurns<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups: T[][] = [];
  let prev: string | null = null;
  for (const item of items) {
    const key = keyOf(item);
    if (key === prev) groups[groups.length - 1].push(item);
    else groups.push([item]);
    prev = key;
  }
  return groups;
}

/** The run of throws the last throw belongs to (the latest turn); empty without throws. */
export const latestTurn = <T>(items: T[], keyOf: (item: T) => string): T[] => groupTurns(items, keyOf).at(-1) ?? [];

/** Turn bookkeeping every adapter shares; the game supplies only its texts and values. */
export type TurnState<T> = {
  /** Darts of the turn in progress; empty once the latest turn has ended. */
  open: T[];
  /** Slot of the next dart (0-2), or null once the game is over. */
  next: 0 | 1 | 2 | null;
  /** What a player's latest completed turn is called, or null before their first one. */
  lastTurnOf: (playerId: string) => TurnText | null;
  /** The hold card for the turn the last dart ended (key and total filled in here), or null while a turn is open. */
  finishedTurn: (build: (turn: T[], playerId: string) => Omit<FinishedTurn, 'key' | 'total'>) => FinishedTurn | null;
};

export function turnState<T extends { playerId: string }>(
  throws: T[],
  keyOf: (t: T) => string,
  view: { finished: boolean; dartNo: number },
  textOf: (turn: T[]) => TurnText,
): TurnState<T> {
  const turns = groupTurns(throws, keyOf);
  // The turn is over once the cursor moved on (or the game ended); otherwise the last group is still open.
  const ended = turns.length > 0 && (view.finished || view.dartNo === 1);
  const completed = ended ? turns : turns.slice(0, -1);
  const last = turns[turns.length - 1];
  return {
    open: ended || !last ? [] : last,
    next: view.finished ? null : ((view.dartNo - 1) as 0 | 1 | 2),
    lastTurnOf: (id) => {
      const mine = completed.filter((t) => t[0].playerId === id);
      return mine.length ? textOf(mine[mine.length - 1]) : null;
    },
    finishedTurn: (build) =>
      ended ? { key: keyOf(last[0]), ...build(last, last[0].playerId), total: textOf(last) } : null,
  };
}

/** The fields of a throw that turn text and the score after a turn depend on (x01 and 121 share them). */
type ScoredThrow = { score: number; remainingBefore: number; isBust: boolean };

/** What a completed turn is called: bust, the finishing checkout (`finishText`), or its counted total. */
export function turnText(turn: ScoredThrow[], finishText: string): TurnText {
  if (turn.some((t) => t.isBust)) return { text: 'Bust', kind: 'penalty' };
  const last = turn[turn.length - 1];
  if (last.remainingBefore - last.score === 0) return { text: finishText, kind: 'success' };
  return { text: String(turn.reduce((s, t) => s + t.score, 0)), kind: 'normal' };
}

/** Points left after a turn; a bust leaves the score as it was at the turn's start. */
export const remainingAfter = (turn: ScoredThrow[]): number =>
  turn.some((t) => t.isBust) ? turn[0].remainingBefore : turn[turn.length - 1].remainingBefore - turn[turn.length - 1].score;
