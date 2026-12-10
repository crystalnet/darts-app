import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlayerStatsSheet } from '../../../src/ui/ds/components/PlayerStatsSheet'

afterEach(cleanup)

const facts = [{ label: 'Remaining', value: 121 }, { label: 'Avg', value: '60.0' }]

describe('PlayerStatsSheet', () => {
  it('renders nothing while closed', () => {
    render(<PlayerStatsSheet open={false} onClose={vi.fn()} name="Anna" facts={facts} rows={[]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the name, the facts and the rows with darts, total, left and a bust mark', () => {
    render(
      <PlayerStatsSheet
        open
        onClose={vi.fn()}
        name="Anna"
        facts={facts}
        listTitle="Turns"
        rows={[
          { key: '1', label: 'Turn 1', chips: [{ segment: 20, multiplier: 3 }, { segment: 5, multiplier: 1 }], value: 65, aside: 236 },
          { key: '2', label: 'Turn 2', chips: [{ segment: 0, multiplier: 0 }], value: 0, aside: 236, bust: true },
        ]}
      />,
    )
    const dialog = screen.getByRole('dialog', { name: 'Anna' })
    const d = within(dialog)
    expect(d.getByText('Remaining').nextSibling?.textContent).toBe('121')
    expect(d.getByText('Avg').nextSibling?.textContent).toBe('60.0')
    expect(d.getByText('Turns')).toBeTruthy()
    const rows = dialog.querySelectorAll('li')
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain('T20')
    expect(rows[0].textContent).toContain('65')
    expect(rows[0].textContent).toContain('236')
    expect(rows[1].textContent).toContain('Bust')
  })

  it('shows the empty note when there are no rows', () => {
    render(<PlayerStatsSheet open onClose={vi.fn()} name="Anna" facts={facts} rows={[]} empty="No darts yet" />)
    expect(screen.getByText('No darts yet')).toBeTruthy()
  })

  it('is read-only: Close and Escape call onClose, there is no Save', () => {
    const onClose = vi.fn()
    render(<PlayerStatsSheet open onClose={onClose} name="Anna" facts={facts} rows={[]} />)
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
