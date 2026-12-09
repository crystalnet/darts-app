// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { fakeD1, type FakeStmt } from './fakeD1'
import * as players from '../../functions/api/players/index'
import * as player from '../../functions/api/players/[id]'

let D1: ReturnType<typeof fakeD1>['D1']

const post = (body: unknown, DB: unknown = D1) =>
  players.onRequestPost({
    request: new Request('https://x/api/players', { method: 'POST', body: JSON.stringify(body) }),
    env: { DB },
  } as never)
const patch = (id: string, body: unknown, DB: unknown = D1) =>
  player.onRequestPatch({
    request: new Request(`https://x/api/players/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    env: { DB },
    params: { id },
  } as never)
const list = async () => (await players.onRequestGet({ env: { DB: D1 } } as never)).json()

/** D1 whose name pre-check never finds anything: simulates a concurrent insert (race). */
const racyDB = () => ({
  ...D1,
  prepare: (sql: string): FakeStmt =>
    /lower\(trim\(name\)\)/.test(sql)
      ? ({ bind: () => ({ first: async () => null }) } as unknown as FakeStmt)
      : D1.prepare(sql),
})

beforeEach(() => {
  D1 = fakeD1().D1
})

describe('POST /api/players', () => {
  it('trims the name', async () => {
    const r = await post({ id: 'a', name: '  Anna  ', isMe: false })
    expect(r.status).toBe(201)
    expect(await list()).toEqual([{ id: 'a', name: 'Anna', isMe: true }])
  })

  it('the first player becomes "me" when nobody is me; later ones do not', async () => {
    expect(await (await post({ id: 'a', name: 'Anna', isMe: false })).json()).toEqual({ id: 'a', name: 'Anna', isMe: true })
    expect(await (await post({ id: 'b', name: 'Ben', isMe: false })).json()).toEqual({ id: 'b', name: 'Ben', isMe: false })
    expect(await list()).toEqual([
      { id: 'a', name: 'Anna', isMe: true },
      { id: 'b', name: 'Ben', isMe: false },
    ])
  })

  it('isMe true still moves "me" to the new player', async () => {
    await post({ id: 'a', name: 'Anna', isMe: false })
    await post({ id: 'b', name: 'Ben', isMe: true })
    expect(await list()).toEqual([
      { id: 'a', name: 'Anna', isMe: false },
      { id: 'b', name: 'Ben', isMe: true },
    ])
  })

  it('409 name taken for a duplicate name, case- and whitespace-insensitive', async () => {
    await post({ id: 'a', name: 'Anna', isMe: false })
    const r = await post({ id: 'b', name: ' aNNa ', isMe: false })
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'name taken' })
  })

  it('409 name taken when the unique index fires (race past the pre-check)', async () => {
    await post({ id: 'a', name: 'Anna', isMe: false })
    const r = await post({ id: 'b', name: 'ANNA', isMe: false }, racyDB())
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'name taken' })
  })

  it('duplicate id is still 409 player exists', async () => {
    await post({ id: 'a', name: 'Anna', isMe: false })
    const r = await post({ id: 'a', name: 'Other', isMe: false })
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'player exists' })
  })
})

describe('PATCH /api/players/:id', () => {
  beforeEach(async () => {
    await post({ id: 'a', name: 'Anna', isMe: false })
    await post({ id: 'b', name: 'Ben', isMe: false })
  })

  it('trims the new name', async () => {
    const r = await patch('b', { name: '  Benny ' })
    expect(await r.json()).toEqual({ id: 'b', name: 'Benny', isMe: false })
  })

  it('may change the case of its own name', async () => {
    expect((await patch('b', { name: 'BEN' })).status).toBe(200)
  })

  it('409 name taken when renaming to another player\'s name', async () => {
    const r = await patch('b', { name: ' anna' })
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'name taken' })
    expect(await list()).toEqual([
      { id: 'a', name: 'Anna', isMe: true },
      { id: 'b', name: 'Ben', isMe: false },
    ])
  })

  it('409 name taken when the unique index fires (race past the pre-check)', async () => {
    const r = await patch('b', { name: 'anna' }, racyDB())
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'name taken' })
  })

  it('isMe true is exclusive', async () => {
    await patch('b', { isMe: true })
    expect(await list()).toEqual([
      { id: 'a', name: 'Anna', isMe: false },
      { id: 'b', name: 'Ben', isMe: true },
    ])
  })
})
