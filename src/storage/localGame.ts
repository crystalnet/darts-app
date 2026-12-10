import type { G121Game } from '../domain/game121';
import type { HalveItGame } from '../domain/halveIt';
import type { ShanghaiGame } from '../domain/shanghai';
import type { AtcGame, X01Game } from '../domain/types';

const KEY = 'darts.current';

export type CurrentGame =
  | { type: 'x01'; game: X01Game }
  | { type: 'atc'; game: AtcGame }
  | { type: '121'; game: G121Game }
  | { type: 'shanghai'; game: ShanghaiGame }
  | { type: 'halveit'; game: HalveItGame };

const TYPES: string[] = ['x01', 'atc', '121', 'shanghai', 'halveit'];

export function saveCurrent(c: CurrentGame): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // quota / private mode: persistence is best-effort
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Shape check for a stored game: screens read these fields unguarded, so a corrupt
 * entry must load as "no game" rather than crash at render.
 */
function isValid(v: unknown): v is CurrentGame {
  if (!isObj(v) || typeof v.type !== 'string' || !TYPES.includes(v.type)) return false;
  const g = v.game;
  if (!isObj(g) || typeof g.id !== 'string' || typeof g.startedAt !== 'string') return false;
  if (!Array.isArray(g.playerIds) || g.playerIds.length === 0 || !g.playerIds.every((p) => typeof p === 'string')) return false;
  if (!Array.isArray(g.throws) || !isObj(g.settings)) return false;
  const s = g.settings;
  switch (v.type) {
    case 'x01':
    case '121':
      return typeof s.start === 'number';
    case 'shanghai':
      return typeof s.rounds === 'number';
    case 'halveit':
      return Array.isArray(s.targets) && s.targets.length > 0;
    default:
      return true;
  }
}

export function loadCurrent(): CurrentGame | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as CurrentGame | null;
    return isValid(v) ? v : null;
  } catch {
    return null;
  }
}

export function clearCurrent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
