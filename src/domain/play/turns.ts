import type { TurnText } from './model';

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
