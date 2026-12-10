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

export function loadCurrent(): CurrentGame | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as CurrentGame | null;
    if (v && TYPES.includes(v.type) && v.game && typeof v.game === 'object') return v;
    return null;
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
