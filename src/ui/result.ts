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
export function rematch<C extends CurrentGame>(c: C): C {
  const [first, ...rest] = c.game.playerIds;
  const base = {
    id: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    throws: [],
    playerIds: first === undefined ? [] : [...rest, first],
  };
  return { ...c, game: { ...c.game, ...base } } as C;
}

export { winnerHeadline as resultHeadline } from '../domain/format';
