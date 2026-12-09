import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Icon } from '../../../src/ui/ds/atoms/Icon'

it('renders an aria-hidden inline svg with a path', () => {
  const { container } = render(<Icon name="undo" />)
  const svg = container.querySelector('svg')!
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  expect(svg.querySelector('path')).not.toBeNull()
})
