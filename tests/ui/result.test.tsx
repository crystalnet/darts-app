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

it('save, undo last dart, save again keeps ONE payload with the final throws', () => {
  const extra = { ...x01.game.throws[0], dartNo: 2 as const }
  const first: CurrentGame = { type: 'x01', game: { ...x01.game, throws: [x01.game.throws[0], extra] } }
  saveFinished(first)
  saveFinished(x01) // undo removed the second dart, then finished again
  const p = pending()
  expect(p).toHaveLength(1)
  expect(p[0].darts).toHaveLength(1)
})

it('storage failure returns false and keeps current; a later call succeeds', () => {
  saveCurrent(x01)
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  expect(saveFinished(x01)).toBe(false)
  spy.mockRestore()
  expect(loadCurrent()).not.toBeNull()
  expect(saveFinished(x01)).toBe(true)
  expect(pending()).toHaveLength(1)
  expect(loadCurrent()).toBeNull()
})

it('rematch handles 1 player, 2 players and atc', () => {
  const one = { ...x01, game: { ...x01.game, playerIds: ['a'] } }
  const two = { ...x01, game: { ...x01.game, playerIds: ['a', 'b'] } }
  expect(rematch(one).game.playerIds).toEqual(['a'])
  expect(rematch(two).game.playerIds).toEqual(['b', 'a'])
  const atc: CurrentGame = {
    type: 'atc',
    game: { id: 'g2', settings: { bullFinish: true }, playerIds: ['a', 'b'], throws: [], startedAt: '2026-01-01T00:00:00.000Z' },
  }
  const r = rematch(atc)
  expect(r.type).toBe('atc')
  expect(r.game.playerIds).toEqual(['b', 'a'])
  expect(r.game.settings).toEqual({ bullFinish: true })
  expect(r.game.id).not.toBe('g2')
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

it.each([
  { type: '121', game: { id: 'n1', settings: { start: 121, dartLimit: null, roundsToWin: 1, soloRounds: 5 }, playerIds: ['a', 'b'], throws: [], startedAt: 'x' } },
  { type: 'shanghai', game: { id: 'n2', settings: { rounds: 7 }, playerIds: ['a', 'b'], throws: [], startedAt: 'x' } },
  { type: 'halveit', game: { id: 'n3', settings: { targets: [{ kind: 'bull' }] }, playerIds: ['a', 'b'], throws: [], startedAt: 'x' } },
] as CurrentGame[])('rematch works for $type', (c) => {
  const r = rematch(c)
  expect(r.type).toBe(c.type)
  expect(r.game.id).not.toBe(c.game.id)
  expect(r.game.playerIds).toEqual(['b', 'a'])
  expect(r.game.throws).toEqual([])
  expect(r.game.settings).toEqual(c.game.settings)
})
