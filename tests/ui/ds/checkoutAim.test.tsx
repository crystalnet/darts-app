/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { CheckoutAim } from '../../../src/ui/ds/components/CheckoutAim'

const route = [{ segment: 19, multiplier: 3 as const }, { segment: 12, multiplier: 2 as const }]
const css = (f: string) => readFileSync(join(__dirname, '../../../src/ui/ds/components', f), 'utf8')

it('lights the route on the board with numbered markers and prints it', () => {
  const { container, getByRole, getByText } = render(<CheckoutAim route={route} />)
  expect(getByRole('img', { name: 'Target T19, D12' })).toBeTruthy()
  expect(container.querySelectorAll('.db-cell.is-lit')).toHaveLength(2)
  expect([...container.querySelectorAll('.db-tag')].map((t) => t.textContent)).toEqual(['1', '2'])
  expect(getByText('T19 · D12')).toBeTruthy()
})

it('renders nothing visible for an empty route', () => {
  const { container } = render(<CheckoutAim route={[]} />)
  expect(container.querySelector('.is-lit')).toBeNull()
  expect(container.querySelector('.aim__route')?.textContent).toBe('')
})

it('shrinks by room: board takes the leftover height, rows and keys compact on container queries', () => {
  const maxH = (src: string, container: string) =>
    [...src.matchAll(new RegExp(`@container ${container} \\(max-height: (\\d+)px\\)`, 'g'))].map((m) => Number(m[1]))
  // the board has no step thresholds: it flexes into the space below the scoreboard, so it always shrinks first
  expect(css('checkout-aim.css')).not.toMatch(/@container/)
  expect(css('checkout-aim.css')).toMatch(/\.aim\s*\{[^}]*flex:\s*1 1 0/)
  expect(maxH(css('scoreboard.css'), 'game-main').length).toBeGreaterThan(0)
  expect(maxH(css('data.css'), 'game').length).toBeGreaterThan(0)
})
