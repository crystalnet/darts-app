// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { fakeD1 } from './fakeD1'
import * as games from '../../functions/api/games/index'
import * as game from '../../functions/api/games/[id]'

let D1: ReturnType<typeof fakeD1>['D1']
let db: ReturnType<typeof fakeD1>['db']
beforeEach(() => {
  ;({ D1, db } = fakeD1())
  for (const id of ['a', 'b', 'c']) db.prepare('INSERT INTO players (id, name) VALUES (?, ?)').run(id, id)
})

const put = (body: Record<string, unknown>) =>
  game.onRequestPut({
    request: new Request(`https://x/api/games/${body.id}`, { method: 'PUT', body: JSON.stringify(body) }),
    env: { DB: D1 },
    params: { id: body.id },
  } as never)
const list = async () =>
  (await games.onRequestGet({ request: new Request('https://x/api/games'), env: { DB: D1 } } as never)).json() as Promise<
    Record<string, unknown>[]
  >
const base = (over: object) => ({
  id: 'g1', type: 'shanghai', status: 'finished', settings: {}, playerIds: ['a', 'b', 'c'],
  startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T10:20:00Z', winnerPlayerId: null, darts: [], ...over,
})

describe('games API ties', () => {
  it('stores and returns tiedPlayerIds for a new game type', async () => {
    expect((await put(base({ tiedPlayerIds: ['a', 'b'] }))).status).toBe(200)
    const [g] = await list()
    expect(g.type).toBe('shanghai')
    expect(g.tiedPlayerIds).toEqual(['a', 'b'])
  })
  it('a game with a winner has no ties', async () => {
    await put(base({ id: 'g2', winnerPlayerId: 'a' }))
    expect((await list())[0].tiedPlayerIds).toBeUndefined()
  })
  it('still derives ties for old ATC rows with no stored ties', async () => {
    const dart = (playerId: string, n: number) => ({
      leg: 1, playerId, turn: n, dartNo: 1, segment: n, multiplier: 1, score: 0, isBust: false, remainingBefore: null,
    })
    await put(base({ id: 'g3', type: 'atc', settings: { bullFinish: false }, playerIds: ['a', 'b'], darts: (['a', 'b'] as const).flatMap((p) => Array.from({ length: 20 }, (_, i) => dart(p, i + 1))) }))
    expect((await list())[0].tiedPlayerIds).toEqual(['a', 'b'])
  })
})
