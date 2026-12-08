import type { GamePayload, GameSummary, Player, PlayerStats } from '../domain/types';
import { setLoggedIn } from '../storage/session';

export class AuthError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'AuthError';
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) {
    setLoggedIn(false);
    throw new AuthError();
  }
  if (!res.ok) throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`);
  return res;
}

const json = async <T>(method: string, path: string): Promise<T> =>
  (await request(method, path)).json() as Promise<T>;

export const api = {
  async login(pw: string): Promise<void> {
    await request('POST', '/api/login', { password: pw });
    setLoggedIn(true);
  },
  players: () => json<Player[]>('GET', '/api/players'),
  async addPlayer(p: Player): Promise<void> {
    await request('POST', '/api/players', p);
  },
  async updatePlayer(id: string, patch: Partial<Player>): Promise<void> {
    await request('PATCH', `/api/players/${encodeURIComponent(id)}`, patch);
  },
  async putGame(p: GamePayload): Promise<void> {
    await request('PUT', `/api/games/${encodeURIComponent(p.id)}`, p);
  },
  games: () => json<GameSummary[]>('GET', '/api/games?limit=50'),
  async deleteGame(id: string): Promise<void> {
    await request('DELETE', `/api/games/${encodeURIComponent(id)}`);
  },
  stats: (playerId: string) => json<PlayerStats>('GET', `/api/stats/${encodeURIComponent(playerId)}`),
};
