import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { pending } from '../../src/storage/outbox'
import type { CurrentGame } from '../../src/storage/localGame'
import { loadCurrent, saveCurrent } from '../../src/storage/localGame'
import { ResultPanel } from '../../src/ui/ds/components/ResultPanel'
import { rematch, resultHeadline, saveFinished } from '../../src/ui/result'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const x01: CurrentGame = {
  type: 'x01',
  game: {
    id: 'g1',
    settings: { start: 501, doubleOut: true, doubleIn: false, legsToWin: 1 },
    playerIds: ['a', 'b', 'c'],
    startedAt: '2026-01-01T00:00:00.000Z',
    throws: [
      { leg: 1, playerId: 'a', turn: 1, dartNo: 1, dart: { segment: 20, multiplier: 3 }, score: 60, remainingBefore: 501, isBust: false },
    ],
  },
}

it('saveFinished enqueues once per game id and clears current', () => {
  saveCurrent(x01)
  expect(saveFinished(x01)).toBe(true)
  expect(saveFinished(x01)).toBe(true)
  expect(pending()).toHaveLength(1)
  expect(loadCurrent()).toBeNull()
})

it('rematch rotates players, keeps settings, fresh id, no throws', () => {
  const r = rematch(x01)
  expect(r.type).toBe('x01')
  expect(r.game.playerIds).toEqual(['b', 'c', 'a'])
  expect(r.game.settings).toEqual(x01.game.settings)
  expect(r.game.id).not.toBe('g1')
  expect(r.game.throws).toEqual([])
  expect(r.game.startedAt).not.toBe(x01.game.startedAt)
  expect(x01.game.playerIds).toEqual(['a', 'b', 'c'])
})

it('resultHeadline names the winner or the tied players', () => {
  expect(resultHeadline(['Konsti'])).toBe('Konsti wins')
  expect(resultHeadline(['A', 'B'])).toBe('A and B tie')
  expect(resultHeadline(['A', 'B', 'C'])).toBe('A, B and C tie')
  expect(resultHeadline([])).toBe('Game over')
})

it('ResultPanel renders headline, table and wired buttons', () => {
  const onPlayAgain = vi.fn()
  const onHome = vi.fn()
  const onUndo = vi.fn()
  render(<ResultPanel headline="Konsti wins" table={<p>the table</p>} onPlayAgain={onPlayAgain} onHome={onHome} onUndo={onUndo} />)
  expect(screen.getByText('Konsti wins')).toBeTruthy()
  expect(screen.getByText('the table')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
  fireEvent.click(screen.getByRole('button', { name: 'Home' }))
  fireEvent.click(screen.getByRole('button', { name: 'Undo last dart' }))
  expect(onPlayAgain).toHaveBeenCalledOnce()
  expect(onHome).toHaveBeenCalledOnce()
  expect(onUndo).toHaveBeenCalledOnce()
})
