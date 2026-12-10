import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { AppScreen } from '../../../src/ui/ds/templates/AppScreen'
import { GAMES, gameImageUrl } from '../../../src/ui/games'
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
  expect(screen.getByRole('button', { name: 'Quit' }).className).toContain('ds-btn--danger-text')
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
  expect(start.className).toContain('ds-btn--block')
})

it('Cancelling the Quit sheet does not call onQuit', () => {
  const onQuit = vi.fn()
  render(layout({ onQuit }))
  fireEvent.click(screen.getByRole('button', { name: 'Quit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onQuit).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('GameLayout fires onUndo and onBack and renders the status slot', () => {
  const onUndo = vi.fn()
  const onBack = vi.fn()
  render(layout({ onUndo, onBack, status: <p>status</p> }))
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(onUndo).toHaveBeenCalledOnce()
  expect(onBack).toHaveBeenCalledOnce()
  expect(screen.getByText('status')).toBeTruthy()
})

it('SetupLayout fires onBack and onStart; disabled Start does not fire', () => {
  const onStart = vi.fn()
  const onBack = vi.fn()
  const { rerender } = render(
    <SetupLayout title="X01" gameKey="x01" onBack={onBack} onStart={onStart} startLabel="Go">
      <p>s</p>
    </SetupLayout>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  fireEvent.click(screen.getByRole('button', { name: 'Go' }))
  expect(onBack).toHaveBeenCalledOnce()
  expect(onStart).toHaveBeenCalledOnce()
  rerender(
    <SetupLayout title="X01" gameKey="x01" onBack={onBack} onStart={onStart} startLabel="Go" startDisabled>
      <p>s</p>
    </SetupLayout>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Go' }))
  expect(onStart).toHaveBeenCalledOnce()
})

it('ResumeCard shows the game name; GameCard image uses the BASE_URL path', () => {
  const { container } = render(
    <>
      <ResumeCard gameKey="atc" players={['A']} onResume={() => {}} />
      <GameCard meta={GAMES[0]} />
    </>,
  )
  expect(screen.getByText('Around the Clock')).toBeTruthy()
  expect(container.querySelector('.gcard img')!.getAttribute('src')).toBe(import.meta.env.BASE_URL + GAMES[0].image)
  expect(gameImageUrl(GAMES[0])).toBe(import.meta.env.BASE_URL + GAMES[0].image)
})

it('AppScreen renders top, bottomAction and nav slots', () => {
  render(
    <AppScreen top={<p>top</p>} bottomAction={<p>action</p>} nav={<p>nav</p>}>
      <p>body</p>
    </AppScreen>,
  )
  for (const t of ['top', 'body', 'action', 'nav']) expect(screen.getByText(t)).toBeTruthy()
})

// jsdom does no layout, so the safe-area contract is pinned at the CSS source level.
it('safe-area: body pads horizontally only; frames own the vertical insets', () => {
  const base = readFileSync('src/ui/ds/base.css', 'utf8')
  const body = /\nbody\s*{([^}]*)}/.exec(base)![1]
  expect(body).not.toMatch(/safe-area-inset-(top|bottom)/)
  const css = readFileSync('src/ui/ds/components/layouts.css', 'utf8')
  for (const frame of ['app-screen', 'game']) {
    const rule = new RegExp(`\\.${frame} {([^}]*)}`).exec(css)![1]
    expect(rule).toMatch(/box-sizing: border-box/)
    expect(rule).toMatch(/padding-top: env\(safe-area-inset-top\)/)
    expect(rule).toMatch(/padding-bottom: env\(safe-area-inset-bottom\)/)
  }
})

it('AppScreen backdrop is aria-hidden and outside main', () => {
  const { container } = render(
    <AppScreen backdrop={<i data-testid="art" />}>
      <p>body</p>
    </AppScreen>,
  )
  const art = screen.getByTestId('art')
  const wrap = art.closest('.app-screen__backdrop')!
  expect(wrap.getAttribute('aria-hidden')).toBe('true')
  expect(container.querySelector('main')!.contains(art)).toBe(false)
})

it('AppScreen center option centres the body', () => {
  const { container } = render(
    <AppScreen center>
      <p>body</p>
    </AppScreen>,
  )
  expect(container.querySelector('main')!.className).toContain('app-screen__body--center')
})

it('GameCard disabled is not clickable and shows Soon', () => {
  const onClick = vi.fn()
  render(<GameCard meta={GAMES[2]} disabled onClick={onClick} />)
  const btn = screen.getByRole('button', { name: /121/ }) as HTMLButtonElement
  expect(btn.disabled).toBe(true)
  fireEvent.click(btn)
  expect(onClick).not.toHaveBeenCalled()
  expect(screen.getByText('Soon')).toBeTruthy()
})
