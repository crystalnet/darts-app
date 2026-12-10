import type { CurrentGame } from '../storage/localGame';
import { clearCurrent } from '../storage/localGame';
import { finishCurrent } from './finishCurrent';

/**
 * Autosave when the result screen is left. enqueue replaces an entry with the
 * same game id, so this is idempotent and always sends the latest state (also
 * after finish -> Undo last dart -> finish). Clears the current game only on
 * success; returns false if storage failed (current is kept, a later call retries).
 */
export function saveFinished(c: CurrentGame): boolean {
  if (!finishCurrent(c)) return false;
  clearCurrent();
  return true;
}

/** Same type and settings, fresh id/start, no throws; the first player moves to the end. */
export function rematch(c: CurrentGame): CurrentGame {
  const [first, ...rest] = c.game.playerIds;
  const base = {
    id: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    throws: [],
    playerIds: first === undefined ? [] : [...rest, first],
  };
  return c.type === 'x01'
    ? { type: 'x01', game: { ...c.game, ...base } }
    : { type: 'atc', game: { ...c.game, ...base } };
}

/** "A wins", or "A and B tie" / "A, B and C tie" when several players share the win. */
export function resultHeadline(winnerNames: string[]): string {
  if (winnerNames.length === 0) return 'Game over';
  if (winnerNames.length === 1) return `${winnerNames[0]} wins`;
  const head = winnerNames.slice(0, -1).join(', ');
  return `${head} and ${winnerNames[winnerNames.length - 1]} tie`;
}
