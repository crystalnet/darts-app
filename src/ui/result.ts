import type { CurrentGame } from '../storage/localGame';
import { clearCurrent } from '../storage/localGame';
import { finishCurrent } from './finishCurrent';

/** Game ids already queued this session, so re-renders or double taps never enqueue twice. */
const saved = new Set<string>();

/**
 * Autosave when the result screen is left: queues the finished game once per
 * game id and clears the current game. Returns false if storage failed (the
 * current game is kept then, and a later call retries).
 */
export function saveFinished(c: CurrentGame): boolean {
  if (!saved.has(c.game.id)) {
    if (!finishCurrent(c)) return false;
    saved.add(c.game.id);
  }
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
