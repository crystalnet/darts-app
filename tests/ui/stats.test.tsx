import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('react-chartjs-2', () => ({
  Line: (p: { data: { labels: string[] } }) => <canvas data-testid="line" data-labels={p.data.labels.join(',')} />,
  Bar: (p: { data: { labels: string[] } }) => <canvas data-testid="bar" data-labels={p.data.labels.join(',')} />,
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
  g121: {
    '9': { games: [{ gameId: 'r1', startedAt: '2026-01-04T10:00:00Z', highestCheckout: 121, rounds: 2, checkouts: 1 }], best: 121, successRate: 0.5, avgDartsPerCheckout: 4.5 },
    '12': { games: [{ gameId: 'r2', startedAt: '2026-01-05T10:00:00Z', highestCheckout: null, rounds: 3, checkouts: 0 }], best: null, successRate: 0, avgDartsPerCheckout: null },
    '15': { games: [], best: null, successRate: null, avgDartsPerCheckout: null },
    off: { games: [], best: null, successRate: null, avgDartsPerCheckout: null },
  },
  shanghai: { games: [{ gameId: 's1', startedAt: '2026-01-06T10:00:00Z', total: 88, shanghai: false }], best: 88, shanghais: 2 },
  halveit: { games: [{ gameId: 'h1', startedAt: '2026-01-07T10:00:00Z', total: 140 }], best: 140, hitRateByRound: [0.5, null] },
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

/** Opens the game chooser sheet and picks a game by its full name. */
function pickGame(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /Game/ }))
  const dialog = screen.getByRole('dialog', { name: 'Choose game' })
  fireEvent.click(within(dialog).getByRole('button', { name }))
  expect(screen.queryByRole('dialog')).toBeNull()
}

describe('Stats', () => {
  it('offers all five games with full names in the chooser', async () => {
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('55.6')
    fireEvent.click(screen.getByRole('button', { name: /Game/ }))
    const dialog = screen.getByRole('dialog', { name: 'Choose game' })
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['X01', 'Around the Clock', '121', 'Shanghai', 'Halve-It'])
    expect(within(dialog).getByRole('button', { name: 'X01' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('121 section: limit segmented, starts on the most played limit', async () => {
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('55.6')
    pickGame('121')
    expect(screen.getByRole('radio', { name: '9 darts' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('Highest checkout').nextSibling?.textContent).toBe('121')
    expect(screen.getByText('Success rate').nextSibling?.textContent).toBe('50%')
    expect(screen.getByText('Darts / checkout').nextSibling?.textContent).toBe('4.5')
    fireEvent.click(screen.getByRole('radio', { name: '12 darts' }))
    expect(screen.getByText('Success rate').nextSibling?.textContent).toBe('0%')
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    expect(screen.getByText('No 121 games with this limit yet')).toBeTruthy()
  })

  it('re-picks the default 121 limit when the player changes', async () => {
    vi.mocked(api.stats).mockImplementation(async (id) => {
      const p = payload(60)
      if (id === 'p1') {
        // Konsti plays the 12-dart limit only
        p.g121['12'].games = [...p.g121['9'].games]
        p.g121['9'].games = []
      }
      return p
    })
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('60.0')
    pickGame('121')
    expect(screen.getByRole('radio', { name: '9 darts' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: /Player/ }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Choose player' })).getByRole('button', { name: /^Konsti/ }))
    await waitFor(() => expect(screen.getByRole('radio', { name: '12 darts' }).getAttribute('aria-checked')).toBe('true'))
  })

  it('Halve-It bar chart omits rounds nobody threw', async () => {
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('55.6')
    pickGame('Halve-It')
    expect(screen.getByTestId('bar').getAttribute('data-labels')).toBe('R1')
  })

  it('Shanghai and Halve-It sections', async () => {
    render(<Stats navigate={vi.fn()} />)
    await screen.findByText('55.6')
    pickGame('Shanghai')
    expect(screen.getByText('Best score').nextSibling?.textContent).toBe('88')
    expect(screen.getByText('Shanghais').nextSibling?.textContent).toBe('2')
    pickGame('Halve-It')
    expect(screen.getByText('Best score').nextSibling?.textContent).toBe('140')
    expect(screen.getByTestId('bar')).toBeTruthy()
  })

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
    pickGame('Around the Clock')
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

    pickGame('X01')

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
