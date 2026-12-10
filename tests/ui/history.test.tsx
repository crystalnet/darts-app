import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return { AuthError, api: { players: vi.fn(), games: vi.fn(), deleteGame: vi.fn() } }
})

import { api, AuthError } from '../../src/api/client'
import History from '../../src/ui/screens/History'

const games = [
  { id: 'g1', type: 'x01' as const, status: 'finished' as const, startedAt: '2026-01-01T10:00:00Z', winnerPlayerId: 'p1', playerIds: ['p1', 'p2'] },
  { id: 'g2', type: 'atc' as const, status: 'abandoned' as const, startedAt: '2026-01-02T10:00:00Z', winnerPlayerId: null, playerIds: ['p2'] },
]

beforeEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
  vi.mocked(api.players).mockResolvedValue([
    { id: 'p1', name: 'Konsti', isMe: true },
    { id: 'p2', name: 'Anna', isMe: false },
  ])
  vi.mocked(api.games).mockResolvedValue(games)
  vi.mocked(api.deleteGame).mockResolvedValue(undefined)
})

describe('History', () => {
  it('lists games newest first with badges and winner', async () => {
    render(<History navigate={vi.fn()} />)
    await screen.findByText('Abandoned')
    const rows = screen.getAllByRole('listitem')
    expect(rows[0].textContent).toContain('Around the Clock')
    expect(rows[1].textContent).toContain('X01')
    await waitFor(() => expect(rows[1].textContent).toContain('Konsti vs Anna'))
    expect(screen.getByText('Winner: Konsti')).toBeTruthy()
  })

  it('shows the tied players of an ATC tie', async () => {
    vi.mocked(api.games).mockResolvedValue([
      { id: 'g3', type: 'atc', status: 'finished', startedAt: '2026-01-03T10:00:00Z', winnerPlayerId: null, playerIds: ['p1', 'p2'], tiedPlayerIds: ['p1', 'p2'] },
    ])
    render(<History navigate={vi.fn()} />)
    expect(await screen.findByText('Tie: Konsti, Anna')).toBeTruthy()
  })

  it('lists the new game types with names, a Shanghai tie and a Halve-It winner', async () => {
    vi.mocked(api.games).mockResolvedValue([
      { id: 'n1', type: 'shanghai', status: 'finished', startedAt: '2026-01-04T10:00:00Z', winnerPlayerId: null, playerIds: ['p2', 'p1'], tiedPlayerIds: ['p2', 'p1'] },
      { id: 'n2', type: 'halveit', status: 'finished', startedAt: '2026-01-03T10:00:00Z', winnerPlayerId: 'p2', playerIds: ['p1', 'p2'] },
      { id: 'n3', type: '121', status: 'finished', startedAt: '2026-01-02T10:00:00Z', winnerPlayerId: 'p1', playerIds: ['p1'] },
    ])
    render(<History navigate={vi.fn()} />)
    expect(await screen.findByText('Tie: Anna, Konsti')).toBeTruthy()
    const rows = screen.getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Shanghai'),
      expect.stringContaining('Halve-It'),
      expect.stringContaining('121'),
    ])
    expect(screen.getByText('Winner: Anna')).toBeTruthy()
  })

  it('delete opens a confirm sheet; confirming calls the API and removes the row', async () => {
    render(<History navigate={vi.fn()} />)
    await screen.findByText('Abandoned')
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete game' })[0])
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(api.deleteGame).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(api.deleteGame).toHaveBeenCalledWith('g2')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the game when the sheet is cancelled', async () => {
    render(<History navigate={vi.fn()} />)
    await screen.findByText('Abandoned')
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete game' })[0])
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(api.deleteGame).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('a failed delete shows a message and keeps the row; a later success clears it', async () => {
    vi.mocked(api.deleteGame).mockRejectedValueOnce(new Error('boom'))
    render(<History navigate={vi.fn()} />)
    await screen.findByText('Abandoned')
    const del = async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete game' })[0])
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    }
    await del()
    await screen.findByText('Could not delete game')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    await del()
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(screen.queryByText('Could not delete game')).toBeNull()
  })

  it('shows an empty note and the bottom nav', async () => {
    vi.mocked(api.games).mockResolvedValue([])
    render(<History navigate={vi.fn()} />)
    await screen.findByText('No games yet')
    expect(screen.getByRole('button', { name: 'History' }).getAttribute('aria-current')).toBe('page')
  })

  it('handles offline and auth errors', async () => {
    vi.mocked(api.games).mockRejectedValueOnce(new TypeError('x'))
    render(<History navigate={vi.fn()} />)
    await screen.findByText('History needs a connection')
    cleanup()
    vi.mocked(api.games).mockRejectedValueOnce(new AuthError())
    const navigate = vi.fn()
    render(<History navigate={navigate} />)
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'login' }))
  })
})
