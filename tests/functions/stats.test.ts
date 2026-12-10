// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { fakeD1 } from './fakeD1'
import * as game from '../../functions/api/games/[id]'
import * as stats from '../../functions/api/stats/[playerId]'
import type { PlayerStats } from '../../src/domain/types'

let D1: ReturnType<typeof fakeD1>['D1']
let db: ReturnType<typeof fakeD1>['db']
beforeEach(() => {
  ;({ D1, db } = fakeD1())
  for (const id of ['a', 'b']) db.prepare('INSERT INTO players (id, name) VALUES (?, ?)').run(id, id)
})

const put = (body: Record<string, unknown>) =>
  game.onRequestPut({
    request: new Request(`https://x/api/games/${body.id}`, { method: 'PUT', body: JSON.stringify(body) }),
    env: { DB: D1 },
    params: { id: body.id },
  } as never)
const getStats = async (id: string) =>
  (await stats.onRequestGet({ env: { DB: D1 }, params: { playerId: id } } as never)).json() as Promise<PlayerStats>

const dart = (playerId: string, leg: number, dartNo: number, segment: number, multiplier: number, score: number, remainingBefore: number | null = null) => ({
  leg, playerId, turn: leg, dartNo, segment, multiplier, score, isBust: false, remainingBefore,
})
const base = (over: object) => ({
  id: 'g1', status: 'finished', playerIds: ['a', 'b'], startedAt: '2026-01-01T10:00:00Z',
  finishedAt: '2026-01-01T10:20:00Z', winnerPlayerId: null, ...over,
})

describe('stats API for the new game types', () => {
  it('returns 121, Shanghai and Halve-It stats from stored games', async () => {
    await put(base({ id: 'r', type: '121', settings: { start: 121, dartLimit: 9, roundsToWin: 1, soloRounds: 1 }, winnerPlayerId: 'a', darts: [dart('a', 1, 1, 20, 3, 60, 60)] }))
    await put(base({ id: 's', type: 'shanghai', settings: { rounds: 7 }, winnerPlayerId: 'a', darts: [dart('a', 1, 1, 1, 1, 1), dart('a', 1, 2, 1, 2, 2), dart('a', 1, 3, 1, 3, 3)] }))
    await put(base({ id: 'h', type: 'halveit', settings: { targets: [] }, tiedPlayerIds: ['a', 'b'], darts: [dart('a', 1, 1, 20, 1, 20), dart('a', 1, 2, 0, 0, 0), dart('a', 1, 3, 0, 0, 0)] }))
    const s = await getStats('a')
    expect(s.g121['9'].best).toBe(60)
    expect(s.g121['9'].successRate).toBe(1)
    expect(s.shanghai).toMatchObject({ best: 6, shanghais: 1 })
    expect(s.halveit.best).toBe(20)
    expect(s.halveit.hitRateByRound).toEqual([1 / 3])
  })
})
