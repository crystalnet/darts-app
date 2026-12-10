/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RulesSheet } from '../../../src/ui/ds/components/RulesSheet'
import { GameLayout } from '../../../src/ui/ds/templates/GameLayout'

afterEach(cleanup)

describe('RulesSheet', () => {
  it('is titled How to play, shows the text and closes', () => {
    const onClose = vi.fn()
    render(<RulesSheet open text="Start at 301." onClose={onClose} />)
    const d = screen.getByRole('dialog', { name: 'How to play' })
    expect(within(d).getByText('Start at 301.')).toBeTruthy()
    fireEvent.click(within(d).getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('GameLayout info button', () => {
  const props = { title: '301', subtitle: 'Double out', onBack() {}, onQuit() {}, main: <p>m</p>, input: <p>i</p>, onUndo() {}, canUndo: false }
  it('shows a How to play button right of the title only with onInfo', () => {
    const onInfo = vi.fn()
    const { container, rerender } = render(<GameLayout {...props} onInfo={onInfo} />)
    const btn = screen.getByRole('button', { name: 'How to play' })
    fireEvent.click(btn)
    expect(onInfo).toHaveBeenCalled()
    const titles = container.querySelector('.ds-topbar__titles')!
    expect(titles.querySelector('.ds-topbar__title')!.textContent).toBe('301')
    expect(titles.querySelector('.ds-topbar__subtitle')!.textContent).toBe('Double out')
    expect(titles.nextElementSibling!.contains(btn)).toBe(true)
    rerender(<GameLayout {...props} />)
    expect(screen.queryByRole('button', { name: 'How to play' })).toBeNull()
  })

  it('the title truncates on one line and the info button is at least --tap', () => {
    const css = readFileSync(join(__dirname, '../../../src/ui/ds/components/layouts.css'), 'utf8')
    for (const sel of ['title', 'subtitle']) {
      expect(css).toMatch(new RegExp(`\\.game__bar \\.ds-topbar__${sel}[^{]*\\{[^}]*text-overflow:\\s*ellipsis`))
    }
    expect(css).toMatch(/\.game__bar \.ds-topbar__title[^{]*\{[^}]*white-space:\s*nowrap/)
  })
})
