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
    expect(parseGamePayload(x01({ darts: [dart({ segment: 25, multiplier: 2 })] }))).not.toBeNull()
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
  ])('rejects %s', (_n, p) => {
    expect(parseGamePayload(p)).toBeNull()
  })
})
