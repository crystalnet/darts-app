import { describe, it, expect } from 'vitest'
import { atcTiedPlayers } from '../../functions/lib/atcTie'

const row = (playerId: string, darts: number, hits: number) => ({ playerId, darts, hits })

describe('atcTiedPlayers', () => {
  it('returns finishers with the fewest darts, in seating order', () => {
    const rows = [row('c', 20, 20), row('a', 20, 20), row('b', 21, 20)]
    expect(atcTiedPlayers(['a', 'b', 'c'], rows, false)).toEqual(['a', 'c'])
  })

  it('ignores players who did not complete all targets', () => {
    const rows = [row('a', 18, 18), row('b', 21, 20), row('c', 21, 20)]
    expect(atcTiedPlayers(['a', 'b', 'c'], rows, false)).toEqual(['b', 'c'])
  })

  it('needs 21 hits with bull finish', () => {
    const rows = [row('a', 21, 20), row('b', 22, 21), row('c', 22, 21)]
    expect(atcTiedPlayers(['a', 'b', 'c'], rows, true)).toEqual(['b', 'c'])
  })

  it('returns [] when nobody completed', () => {
    expect(atcTiedPlayers(['a'], [row('a', 9, 3)], false)).toEqual([])
  })
})
