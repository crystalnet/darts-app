import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('react-chartjs-2', () => ({
  Line: (p: { data: { labels: string[] } }) => <canvas data-testid="line" data-labels={p.data.labels.join(',')} />,
  Bar: () => <canvas data-testid="bar" />,
}))
vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return { AuthError, api: { players: vi.fn(), stats: vi.fn(), games: vi.fn(), deleteGame: vi.fn() } }
})

import { api, AuthError } from '../../src/api/client'
import Stats from '../../src/ui/screens/Stats'
import type { PlayerStats } from '../../src/domain/types'

const payload = (avg: number): PlayerStats => ({
  x01: {
    games: [{ gameId: 'g1', startedAt: '2026-01-01T10:00:00Z', threeDartAvg: avg, first9Avg: 50, checkoutAttempts: 2, checkoutHits: 1, highestCheckout: 80, c100: 1, c140: 0, c180: 2, dartsPerLegWon: [21] }],
    totals: { threeDartAvg: avg, first9Avg: 61.25, checkoutAttempts: 2, checkoutHits: 1, checkoutPct: 50, highestCheckout: 80, c100: 1, c140: 0, c180: 2, avgDartsPerLeg: null },
    segmentHits: { T20: 7, '5': 3, D5: 2, Bull: 4, Miss: 9 },
  },
  atc: {
    any: { games: [{ gameId: 'a1', startedAt: '2026-01-02T10:00:00Z', totalDarts: 40, dartsPerTarget: { 1: 1, 2: 5 } }], best: 40, avgDartsPerTarget: { 1: 1, 2: 5 }, hitRateByDart: [0.5, 0.25, null] },
    double: { games: [{ gameId: 'a2', startedAt: '2026-01-03T10:00:00Z', totalDarts: 77, dartsPerTarget: { 1: 4 } }], best: 77, avgDartsPerTarget: { 1: 4 }, hitRateByDart: [0.1, 0.1, 0.1] },
    triple: { games: [], best: null, avgDartsPerTarget: {}, hitRateByDart: [null, null, null] },
  },
})

const players = [
  { id: 'p1', name: 'Konsti', isMe: false },
  { id: 'p2', name: 'Anna', isMe: true },
]

beforeEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
  vi.mocked(api.players).mockResolvedValue(players)
  vi.mocked(api.stats).mockImplementation(async (id) => payload(id === 'p2' ? 55.56 : 70))
})

describe('Stats', () => {
  it('defaults to me, renders tiles, tables and charts, and switches player', async () => {
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('55.6')
    expect(api.stats).toHaveBeenCalledWith('p2')
    expect(screen.getByText('61.3')).toBeTruthy() // first-9 avg, 1 decimal
    expect(screen.getByText('50.0%')).toBeTruthy()
    expect(screen.getByText('Misses: 9')).toBeTruthy()
    expect(screen.getAllByText('–').length).toBeGreaterThan(0) // null darts/leg
    const t20 = screen.getByRole('cell', { name: '20' }).parentElement!
    expect(within(t20).getAllByRole('cell')[3].textContent).toBe('7')
    expect(screen.getAllByTestId('line')).toHaveLength(1)
    expect(screen.queryByTestId('bar')).toBeNull()
    expect(screen.queryByText('Best (darts)')).toBeNull()
    // ATC section only after selecting the game filter
    fireEvent.click(screen.getByRole('radio', { name: 'Around the Clock' }))
    expect(screen.queryByText('Misses: 9')).toBeNull()
    expect(screen.getByTestId('bar')).toBeTruthy()
    expect(screen.getAllByTestId('line')).toHaveLength(1)
    // ATC hit rate per dart of the turn; never-thrown dart shows a dash
    expect(screen.getByText('1st dart').nextSibling?.textContent).toBe('50%')
    expect(screen.getByText('2nd dart').nextSibling?.textContent).toBe('25%')
    expect(screen.getByText('3rd dart').nextSibling?.textContent).toBe('–')
    // ring filter: Doubles shows only the double games, Triples has none
    fireEvent.click(screen.getByRole('radio', { name: 'Doubles' }))
    expect(screen.getByText('Best (darts)').nextSibling?.textContent).toBe('77')
    fireEvent.click(screen.getByRole('radio', { name: 'Triples' }))
    expect(screen.getByText('No ATC sessions yet')).toBeTruthy()

    fireEvent.click(screen.getByRole('radio', { name: 'X01' }))

    // dropdown: open, search, pick
    fireEvent.click(screen.getByRole('button', { name: /Player/ }))
    const dialog = screen.getByRole('dialog', { name: 'Choose player' })
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Search player' }), { target: { value: 'kon' } })
    expect(within(dialog).getAllByRole('button', { name: /Konsti|Anna/ })).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: /^Konsti/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await screen.findByText('70.0')
    expect(api.stats).toHaveBeenCalledWith('p1')
  })

  it('labels chart days in local time, not UTC', async () => {
    const iso = '2026-01-01T23:30:00Z' // already Jan 2 east of UTC
    vi.mocked(api.stats).mockImplementation(async () => {
      const p = payload(60)
      p.x01.games[0].startedAt = iso
      return p
    })
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('60.0')
    const local = new Date(iso).toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })
    expect(screen.getAllByTestId('line')[0].getAttribute('data-labels')).toBe(local)
  })

  it('shows a connection note when offline', async () => {
    vi.mocked(api.stats).mockRejectedValue(new TypeError('Failed to fetch'))
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('Stats need a connection')
  })

  it('navigates to login on AuthError', async () => {
    vi.mocked(api.stats).mockRejectedValue(new AuthError())
    const navigate = vi.fn()
    render(<Stats navigate={navigate} />)
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'login' }))
  })
})
