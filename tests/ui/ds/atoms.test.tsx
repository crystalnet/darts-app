import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Button, DartDots, IconButton, Switch, TextInput } from '../../../src/ui/ds/atoms'

it('Button renders its variant as a class', () => {
  render(<Button variant="danger-text">Quit</Button>)
  expect(screen.getByRole('button', { name: 'Quit' }).className).toContain('btn--danger-text')
})

it('IconButton is findable by its label', () => {
  render(<IconButton icon="close" label="Close" />)
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
})

it('password TextInput toggles type', () => {
  render(<TextInput kind="password" label="Password" value="x" onChange={() => {}} />)
  const input = screen.getByLabelText('Password') as HTMLInputElement
  expect(input.type).toBe('password')
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(input.type).toBe('text')
  expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy()
})

it('Switch calls onChange(true) and has aria-checked', () => {
  const onChange = vi.fn()
  render(<Switch checked={false} onChange={onChange} label="Sound" />)
  const sw = screen.getByRole('switch', { name: 'Sound' })
  expect(sw.getAttribute('aria-checked')).toBe('false')
  fireEvent.click(sw)
  expect(onChange).toHaveBeenCalledWith(true)
})

it('DartDots renders 3 dots, 2 thrown', () => {
  const { container } = render(<DartDots thrown={2} />)
  expect(container.querySelectorAll('.dart-dots__dot')).toHaveLength(3)
  expect(container.querySelectorAll('.is-thrown')).toHaveLength(2)
})
