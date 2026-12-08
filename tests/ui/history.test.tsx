import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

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
    await screen.findByText('abandoned')
    const rows = screen.getAllByRole('listitem')
    expect(rows[0].textContent).toContain('ATC')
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

  it('deletes after confirm and removes the row', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<History navigate={vi.fn()} />)
    await screen.findByText('abandoned')
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete game' })[0])
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(api.deleteGame).toHaveBeenCalledWith('g2')
  })

  it('keeps the game when confirm is declined', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<History navigate={vi.fn()} />)
    await screen.findByText('abandoned')
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete game' })[0])
    expect(api.deleteGame).not.toHaveBeenCalled()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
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
