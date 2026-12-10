import { describe, it, expect } from 'vitest'
import { parseGamePayload } from '../../functions/lib/validate'

const dart = (over: object = {}) => ({
  leg: 1, playerId: 'p1', turn: 1, dartNo: 1, segment: 20, multiplier: 3,
  score: 60, isBust: false, remainingBefore: 501, ...over,
})
const x01 = (over: object = {}): Record<string, unknown> => ({
  id: 'g1', type: 'x01', status: 'finished',
  settings: { start: 501, doubleOut: true, doubleIn: false, legsToWin: 1 },
  playerIds: ['p1', 'p2'], startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T10:20:00Z',
  winnerPlayerId: 'p1', darts: [dart()], ...over,
})
const atc = (): Record<string, unknown> => ({
  id: 'g2', type: 'atc', status: 'abandoned', settings: { bullFinish: true },
  playerIds: ['p1'], startedAt: 'a', finishedAt: 'b', winnerPlayerId: null,
  darts: [dart({ segment: 1, multiplier: 1, score: 1, remainingBefore: null })],
})

describe('parseGamePayload', () => {
  it('accepts valid x01 and atc payloads', () => {
    expect(parseGamePayload(x01())).not.toBeNull()
    expect(parseGamePayload(atc())).not.toBeNull()
    expect(parseGamePayload(x01({ darts: [dart({ segment: 25, multiplier: 2, score: 50 })] }))).not.toBeNull()
  })
  it('accepts each new game type and old payloads without tiedPlayerIds', () => {
    for (const type of ['121', 'shanghai', 'halveit']) {
      expect(parseGamePayload(x01({ type, settings: {} }))).not.toBeNull()
    }
    expect(parseGamePayload(x01())?.tiedPlayerIds).toBeUndefined()
    expect(parseGamePayload(x01({ type: 'cricket' }))).toBeNull()
  })
  it('validates tiedPlayerIds as a subset of playerIds', () => {
    expect(parseGamePayload(x01({ winnerPlayerId: null, tiedPlayerIds: ['p1', 'p2'] }))?.tiedPlayerIds).toEqual(['p1', 'p2'])
    expect(parseGamePayload(x01({ tiedPlayerIds: ['p1', 'zz'] }))).toBeNull()
    expect(parseGamePayload(x01({ tiedPlayerIds: 'p1' }))).toBeNull()
    expect(parseGamePayload(x01({ tiedPlayerIds: ['p1', 'p1'] }))).toBeNull()
  })
  it.each([
    ['non-object', null],
    ['missing id', x01({ id: undefined })],
    ['empty id', x01({ id: '' })],
    ['bad type', x01({ type: 'cricket' })],
    ['bad status', x01({ status: 'running' })],
    ['0 players', x01({ playerIds: [] })],
    ['>6 players', x01({ playerIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })],
    ['segment 21', x01({ darts: [dart({ segment: 21 })] })],
    ['segment 22', x01({ darts: [dart({ segment: 22 })] })],
    ['multiplier 4', x01({ darts: [dart({ multiplier: 4 })] })],
    ['non-integer score', x01({ darts: [dart({ score: 1.5 })] })],
    ['dart player not in game', x01({ darts: [dart({ playerId: 'zz' })] })],
    ['bad winner type', x01({ winnerPlayerId: 5 })],
    ['missing settings', x01({ settings: undefined })],
    ['duplicate playerIds', x01({ playerIds: ['p1', 'p1'] })],
    ['winner not in playerIds', x01({ winnerPlayerId: 'zz' })],
    ['segment 0 with multiplier 1', x01({ darts: [dart({ segment: 0, multiplier: 1, score: 0 })] })],
    ['triple bull', x01({ darts: [dart({ segment: 25, multiplier: 3, score: 75 })] })],
    ['dartNo 0', x01({ darts: [dart({ dartNo: 0 })] })],
    ['dartNo 4', x01({ darts: [dart({ dartNo: 4 })] })],
    ['leg 0', x01({ darts: [dart({ leg: 0 })] })],
    ['turn 0', x01({ darts: [dart({ turn: 0 })] })],
    ['score mismatch', x01({ darts: [dart({ score: 59 })] })],
    ['negative remainingBefore', x01({ darts: [dart({ remainingBefore: -1 })] })],
  ])('rejects %s', (_n, p) => {
    expect(parseGamePayload(p)).toBeNull()
  })
  it('accepts miss, zero-score rows and ATC miss on bull', () => {
    const rows = [
      dart({ segment: 0, multiplier: 0, score: 0 }),
      dart({ score: 0 }),
      dart({ segment: 25, multiplier: 0, score: 0, remainingBefore: null }),
    ]
    expect(parseGamePayload(x01({ darts: rows }))).not.toBeNull()
  })
  it('bounds leg and turn to 1..1000 and the dart count to 5000', () => {
    expect(parseGamePayload(x01({ darts: [dart({ leg: 1000, turn: 1000 })] }))).not.toBeNull()
    expect(parseGamePayload(x01({ darts: [dart({ leg: 1001 })] }))).toBeNull()
    expect(parseGamePayload(x01({ darts: [dart({ turn: 1001 })] }))).toBeNull()
    expect(parseGamePayload(x01({ darts: [dart({ leg: 1e9 })] }))).toBeNull()
    expect(parseGamePayload(x01({ darts: Array.from({ length: 5000 }, () => dart()) }))).not.toBeNull()
    expect(parseGamePayload(x01({ darts: Array.from({ length: 5001 }, () => dart()) }))).toBeNull()
  })
})
