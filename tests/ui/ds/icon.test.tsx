import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Icon, type IconName } from '../../../src/ui/ds/atoms/Icon'

const NAMES: IconName[] = [
  'arrow_back',
  'bar_chart',
  'edit',
  'history',
  'play_arrow',
  'sports_score',
  'undo',
  'visibility',
  'visibility_off',
]

it.each(NAMES)('renders %s as an aria-hidden inline svg with a path', (name) => {
  const { container } = render(<Icon name={name} />)
  const svg = container.querySelector('svg')!
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  expect(svg.querySelector('path')).not.toBeNull()
})
