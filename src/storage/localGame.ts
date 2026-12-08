import type { AtcGame, X01Game } from '../domain/types';

const KEY = 'darts.current';

export type CurrentGame = { type: 'x01'; game: X01Game } | { type: 'atc'; game: AtcGame };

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
    if (v && (v.type === 'x01' || v.type === 'atc') && v.game && typeof v.game === 'object') return v;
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
