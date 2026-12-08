import { api, AuthError } from '../api/client';
import type { Player } from '../domain/types';

const KEY = 'darts.players';

export function cachedPlayers(): Player[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function cachePlayers(list: Player[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // best-effort
  }
}

/** API first (and refresh the cache); network/server failure falls back to the cache; AuthError is rethrown. */
export async function loadPlayers(): Promise<Player[]> {
  try {
    const list = await api.players();
    cachePlayers(list);
    return list;
  } catch (e) {
    if (e instanceof AuthError) throw e;
    return cachedPlayers();
  }
}
