import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Button, DartDots, IconButton, TextInput } from '../../../src/ui/ds/atoms'

it('Button renders its variant as a class', () => {
  render(<Button variant="danger-text">Quit</Button>)
  expect(screen.getByRole('button', { name: 'Quit' }).className).toContain('ds-btn--danger-text')
})

it('IconButton is findable by its label', () => {
  render(<IconButton icon="edit" label="Edit" />)
  expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy()
})

it('password TextInput toggles type', () => {
  render(<TextInput kind="password" label="Password" value="x" onChange={() => {}} />)
  const input = screen.getByLabelText('Password') as HTMLInputElement
  expect(input.type).toBe('password')
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(input.type).toBe('text')
  expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy()
})

it('TextInput error is announced and linked to the input', () => {
  render(<TextInput kind="text" label="Name" value="" onChange={() => {}} error="Name taken" />)
  const input = screen.getByLabelText('Name')
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toBe('Name taken')
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe(alert.id)
})

it('DartDots renders 3 dots, 2 thrown', () => {
  const { container } = render(<DartDots thrown={2} />)
  expect(container.querySelectorAll('.dart-dots__dot')).toHaveLength(3)
  expect(container.querySelectorAll('.is-thrown')).toHaveLength(2)
})
