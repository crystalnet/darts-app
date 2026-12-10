/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlayerStrip } from '../../../src/ui/ds/components/PlayerStrip'

afterEach(cleanup)
const css = readFileSync(join(__dirname, '../../../src/ui/ds/components/playerStrip.css'), 'utf8')

const items = [
  { id: 'a', name: 'Konsti', value: 301, sub: 'Avg 26.0', current: true },
  { id: 'b', name: 'Anna', value: 280, sub: 'Avg 30.1', next: true },
  { id: 'c', name: 'Ben', value: 301, flash: true },
]

describe('PlayerStrip', () => {
  it('calls onSelect with the id on tap and exposes data-player', () => {
    const onSelect = vi.fn()
    render(<PlayerStrip items={items} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'Anna 280' }))
    expect(onSelect).toHaveBeenCalledWith('b')
    expect(document.querySelectorAll('.pstrip__item')[1].getAttribute('data-player')).toBe('b')
  })

  it('accessible name defaults to name + value, or takes label', () => {
    render(<PlayerStrip items={[{ id: 'a', name: 'Ben', value: 275, label: 'Ben 275, average 26.0' }, { id: 'b', name: 'Eva', value: 3 }]} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Ben 275, average 26.0' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Eva 3' })).toBeTruthy()
    expect(document.querySelector('[data-testid]')).toBeNull()
  })

  it('marks current, flash, and shows the sentence-case Next badge only on the next item', () => {
    render(<PlayerStrip items={items} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Konsti 301' }).getAttribute('aria-current')).toBe('true')
    expect(document.querySelectorAll('.pstrip__item.is-bust')).toHaveLength(1)
    expect(screen.getByText('Next')).toBeTruthy()
    expect(screen.queryByText('next')).toBeNull()
  })

  it('every item has the same structure: name, value, sub slot, badge slot (symmetry)', () => {
    render(<PlayerStrip items={items} onSelect={() => {}} />)
    for (const el of document.querySelectorAll('.pstrip__item')) {
      expect([...el.children].map((c) => c.className.split(' ')[0])).toEqual([
        'pstrip__name', 'pstrip__value', 'pstrip__sub', 'pstrip__badge',
      ])
    }
  })

  it('reserves a fixed-height badge and sub slot, is at least --tap high, hides sub by container query', () => {
    expect(css).toMatch(/\.pstrip__badge\s*\{[^}]*min-height/)
    expect(css).toMatch(/\.pstrip__sub\s*\{[^}]*min-height/)
    expect(css).toMatch(/\.pstrip__item\s*\{[^}]*min-height:\s*var\(--tap\)/)
    expect(css).toMatch(/\.pstrip__item\s*\{[^}]*container:\s*mini\s*\/\s*inline-size/)
    expect(css).toMatch(/@container mini \(max-width: 56px\)\s*\{[^}]*pstrip__sub/)
  })
})
