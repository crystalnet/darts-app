// Per game type: who played recently (most recent first) and the last lineup (throw order).
// Updated when a game is started; drives the setup screens' player list and preselection.

import type { GameType } from '../domain/types';
export type { GameType };
export type Recent = { recent: string[]; last: string[] };

const MAX = 8;
const key = (t: GameType) => `darts.recent.${t}`;
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

export function loadRecent(type: GameType): Recent {
  try {
    const v = JSON.parse(localStorage.getItem(key(type)) ?? 'null') as Partial<Recent> | null;
    if (v && isIds(v.recent) && isIds(v.last)) return { recent: v.recent, last: v.last };
  } catch {
    // corrupt: treat as no history
  }
  return { recent: [], last: [] };
}

export function recordGameStart(type: GameType, playerIds: string[]): void {
  const prev = loadRecent(type).recent.filter((id) => !playerIds.includes(id));
  const next: Recent = { recent: [...playerIds, ...prev].slice(0, MAX), last: [...playerIds] };
  try {
    localStorage.setItem(key(type), JSON.stringify(next));
  } catch {
    // best-effort
  }
}
