import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { GAMES } from '../../../src/ui/games'
import { BottomNav } from '../../../src/ui/ds/components/BottomNav'
import { GameCard } from '../../../src/ui/ds/components/GameCard'
import { ResumeCard } from '../../../src/ui/ds/components/ResumeCard'
import { GameLayout } from '../../../src/ui/ds/templates/GameLayout'
import { SetupLayout } from '../../../src/ui/ds/templates/SetupLayout'

afterEach(cleanup)

const layout = (over = {}) => (
  <GameLayout title="X01" onBack={() => {}} onQuit={() => {}} main={<p>main</p>} input={<p>pad</p>} onUndo={() => {}} canUndo {...over} />
)

it('GameLayout has Back, Quit (danger-text) and Undo; Undo comes after the input', () => {
  render(layout())
  expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Quit' }).className).toContain('btn--danger-text')
  const undo = screen.getByRole('button', { name: 'Undo' })
  expect(screen.getByText('pad').compareDocumentPosition(undo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})

it('Quit opens a confirm sheet and only the confirm calls onQuit', () => {
  const onQuit = vi.fn()
  render(layout({ onQuit }))
  fireEvent.click(screen.getByRole('button', { name: 'Quit' }))
  expect(onQuit).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Quit game' }))
  expect(onQuit).toHaveBeenCalledOnce()
})

it('Undo is disabled when canUndo is false', () => {
  render(layout({ canUndo: false }))
  expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true)
})

it('GameCard has a decorative image and the name as button name', () => {
  const onClick = vi.fn()
  const { container } = render(<GameCard meta={GAMES[0]} onClick={onClick} />)
  expect(container.querySelector('img')!.getAttribute('alt')).toBe('')
  fireEvent.click(screen.getByRole('button', { name: 'X01' }))
  expect(onClick).toHaveBeenCalled()
})

it('BottomNav marks the active tab and navigates', () => {
  const navigate = vi.fn()
  render(<BottomNav active="stats" navigate={navigate} />)
  expect(screen.getByRole('button', { name: 'Stats' }).getAttribute('aria-current')).toBe('page')
  expect(screen.getByRole('button', { name: 'Play' }).getAttribute('aria-current')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'History' }))
  expect(navigate).toHaveBeenCalledWith({ name: 'history' })
})

it('ResumeCard resumes via the play FAB', () => {
  const onResume = vi.fn()
  render(<ResumeCard gameKey="atc" players={['Konsti', 'Anna']} onResume={onResume} />)
  expect(screen.getByText('Konsti · Anna')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Resume game' }))
  expect(onResume).toHaveBeenCalled()
})

it('SetupLayout has back, one h1, and a full-width Start that can be disabled', () => {
  render(
    <SetupLayout title="X01" gameKey="x01" onBack={() => {}} onStart={() => {}} startDisabled>
      <p>sections</p>
    </SetupLayout>,
  )
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
  const start = screen.getByRole('button', { name: 'Start' }) as HTMLButtonElement
  expect(start.disabled).toBe(true)
  expect(start.className).toContain('btn--block')
})
