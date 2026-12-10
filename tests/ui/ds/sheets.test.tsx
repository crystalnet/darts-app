import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { Button } from '../../../src/ui/ds/atoms'
import { SettingRow } from '../../../src/ui/ds/molecules'
import { ConfirmSheet } from '../../../src/ui/ds/components/ConfirmSheet'
import { EditSheet } from '../../../src/ui/ds/components/EditSheet'
import { Sheet } from '../../../src/ui/ds/components/Sheet'

afterEach(cleanup)

it('Button danger variant renders its class', () => {
  render(<Button variant="danger">Delete</Button>)
  expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('ds-btn--danger')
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
  const scrim = screen.getByTestId('sheet-scrim')
  fireEvent.pointerDown(scrim)
  fireEvent.click(scrim)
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
  expect(confirm.className).toContain('ds-btn--danger')
  expect(screen.getByRole('button', { name: 'Cancel' }).className).toContain('ds-btn--text')
  fireEvent.click(confirm)
  expect(onConfirm).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onCancel).toHaveBeenCalledTimes(2)
})

it('non-destructive ConfirmSheet uses the filled variant', () => {
  render(<ConfirmSheet open title="Go?" confirmLabel="Go" onConfirm={() => {}} onCancel={() => {}} />)
  expect(screen.getByRole('button', { name: 'Go' }).className).toContain('ds-btn--filled')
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

it('EditSheet: rejecting onSave keeps the sheet open, re-enables Save and shows a message', async () => {
  const onSave = vi.fn().mockRejectedValue(new Error('boom'))
  render(<EditSheet open title="Rename" initial="a" onSave={onSave} onCancel={() => {}} />)
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
  await act(async () => {
    fireEvent.click(save)
  })
  expect(screen.getByRole('alert').textContent).toBe("Couldn't save. Try again.")
  expect(save.disabled).toBe(false)
  expect(screen.getByRole('dialog')).toBeTruthy()
})

it('EditSheet: Save is disabled while pending; Enter submits', async () => {
  let resolve!: () => void
  const onSave = vi.fn(() => new Promise<void>((r) => (resolve = r)))
  render(<EditSheet open title="Rename" initial="a" onSave={onSave} onCancel={() => {}} />)
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
  await act(async () => {
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
  })
  expect(onSave).toHaveBeenCalledWith('a')
  expect(save.disabled).toBe(true)
  await act(async () => resolve())
  expect(save.disabled).toBe(false)
})

it('EditSheet: re-opening resets the field to initial', () => {
  const props = { title: 'T', initial: 'a', onSave: () => {}, onCancel: () => {} }
  const { rerender } = render(<EditSheet open {...props} />)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } })
  rerender(<EditSheet open={false} {...props} />)
  rerender(<EditSheet open {...props} />)
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('a')
})

it('scrim: a press that started inside the sheet does not close it', () => {
  const onClose = vi.fn()
  render(
    <Sheet open onClose={onClose} title="T">
      x
    </Sheet>,
  )
  const scrim = screen.getByTestId('sheet-scrim')
  fireEvent.pointerDown(screen.getByRole('dialog'))
  fireEvent.click(scrim)
  expect(onClose).not.toHaveBeenCalled()
})

it('Sheet is portalled into document.body', () => {
  const { container } = render(
    <Sheet open onClose={() => {}} title="T">
      x
    </Sheet>,
  )
  expect(container.querySelector('[role="dialog"]')).toBeNull()
  expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
})

it('Tab trap: zero focusables keeps focus; one wraps to itself; several wrap both ways; outside list goes to ends', () => {
  const tab = (shift = false) => fireEvent.keyDown(document, { key: 'Tab', shiftKey: shift })
  const { rerender } = render(
    <Sheet open onClose={() => {}} title="T">
      text
    </Sheet>,
  )
  const dlg = screen.getByRole('dialog')
  expect(document.activeElement).toBe(dlg)
  tab()
  expect(document.activeElement).toBe(dlg)

  rerender(
    <Sheet open onClose={() => {}} title="T">
      <button>one</button>
    </Sheet>,
  )
  const one = screen.getByText('one')
  one.focus()
  tab()
  expect(document.activeElement).toBe(one)
  tab(true)
  expect(document.activeElement).toBe(one)

  rerender(
    <Sheet open onClose={() => {}} title="T">
      <button>a</button>
      <button>b</button>
    </Sheet>,
  )
  const a = screen.getByText('a')
  const b = screen.getByText('b')
  b.focus()
  tab()
  expect(document.activeElement).toBe(a)
  tab(true)
  expect(document.activeElement).toBe(b)
  // Focus on the dialog container itself: Tab -> first, Shift+Tab -> last.
  screen.getByRole('dialog').focus()
  tab()
  expect(document.activeElement).toBe(a)
  screen.getByRole('dialog').focus()
  tab(true)
  expect(document.activeElement).toBe(b)
})

it('EditSheet renders extra; using a switch inside it does not save', () => {
  const onSave = vi.fn()
  const onToggle = vi.fn()
  render(
    <EditSheet open title="Rename" initial="a" onSave={onSave} onCancel={() => {}} extra={<SettingRow label="This is me" checked={false} onChange={onToggle} />} />,
  )
  fireEvent.click(screen.getByRole('switch', { name: 'This is me' }))
  expect(onToggle).toHaveBeenCalledWith(true)
  expect(onSave).not.toHaveBeenCalled()
})
