import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(cleanup)
import { Button } from '../../../src/ui/ds/atoms'
import { ConfirmSheet } from '../../../src/ui/ds/components/ConfirmSheet'
import { EditSheet } from '../../../src/ui/ds/components/EditSheet'
import { Sheet } from '../../../src/ui/ds/components/Sheet'

it('Button danger variant renders its class', () => {
  render(<Button variant="danger">Delete</Button>)
  expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('btn--danger')
})

it('a closed sheet renders nothing', () => {
  const { container } = render(
    <Sheet open={false} onClose={() => {}} title="T">
      x
    </Sheet>,
  )
  expect(container.innerHTML).toBe('')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('Sheet is a modal dialog; Escape and scrim call onClose', () => {
  const onClose = vi.fn()
  render(
    <Sheet open onClose={onClose} title="Title">
      body
    </Sheet>,
  )
  const dlg = screen.getByRole('dialog', { name: 'Title' })
  expect(dlg.getAttribute('aria-modal')).toBe('true')
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByTestId('sheet-scrim'))
  expect(onClose).toHaveBeenCalledTimes(2)
  fireEvent.click(dlg)
  expect(onClose).toHaveBeenCalledTimes(2)
})

it('Sheet moves focus in on open and restores it on close', () => {
  function Host({ open }: { open: boolean }) {
    return (
      <>
        <button>opener</button>
        <Sheet open={open} onClose={() => {}} title="T">
          <button>inside</button>
        </Sheet>
      </>
    )
  }
  const { rerender } = render(<Host open={false} />)
  const opener = screen.getByText('opener')
  opener.focus()
  rerender(<Host open />)
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  rerender(<Host open={false} />)
  expect(document.activeElement).toBe(opener)
})

it('ConfirmSheet confirm and Cancel/Escape call the right handlers', () => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmSheet
      open
      title="Quit?"
      body="Saved as abandoned"
      confirmLabel="Quit game"
      destructive
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  )
  expect(screen.getByText('Saved as abandoned')).toBeTruthy()
  const confirm = screen.getByRole('button', { name: 'Quit game' })
  expect(confirm.className).toContain('btn--danger')
  expect(screen.getByRole('button', { name: 'Cancel' }).className).toContain('btn--text')
  fireEvent.click(confirm)
  expect(onConfirm).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onCancel).toHaveBeenCalledTimes(2)
})

it('non-destructive ConfirmSheet uses the filled variant', () => {
  render(<ConfirmSheet open title="Go?" confirmLabel="Go" onConfirm={() => {}} onCancel={() => {}} />)
  expect(screen.getByRole('button', { name: 'Go' }).className).toContain('btn--filled')
})

it('EditSheet saves the typed value and shows an error', () => {
  const onSave = vi.fn()
  render(<EditSheet open title="Rename" initial="Kon" onSave={onSave} onCancel={() => {}} error="Name taken" />)
  const input = screen.getByRole('textbox') as HTMLInputElement
  expect(input.value).toBe('Kon')
  expect(screen.getByRole('alert').textContent).toBe('Name taken')
  fireEvent.change(input, { target: { value: 'Konsti' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSave).toHaveBeenCalledWith('Konsti')
})
