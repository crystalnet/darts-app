import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { DataTable } from '../../../src/ui/ds/components/DataTable'
import { DartInput } from '../../../src/ui/ds/components/DartInput'
import { HitMissPad } from '../../../src/ui/ds/components/HitMissPad'

afterEach(cleanup)
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('DartInput', () => {
  it('Triple then 20 throws T20 and resets to Single', () => {
    const onDart = vi.fn()
    render(<DartInput onDart={onDart} />)
    click('Triple')
    click('20')
    expect(onDart).toHaveBeenCalledWith({ segment: 20, multiplier: 3 })
    expect(screen.getByRole('button', { name: 'Single' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('Bull is {25,2}, 25 is {25,1}, Miss is {0,0}', () => {
    const onDart = vi.fn()
    render(<DartInput onDart={onDart} />)
    click('Bull')
    click('25')
    click('Miss')
    expect(onDart.mock.calls.map((c) => c[0])).toEqual([
      { segment: 25, multiplier: 2 },
      { segment: 25, multiplier: 1 },
      { segment: 0, multiplier: 0 },
    ])
  })

  it('Double then 25 is {25,2}; Single 25 is {25,1}; the modifier resets after', () => {
    const onDart = vi.fn()
    render(<DartInput onDart={onDart} />)
    click('Double')
    click('25')
    expect(onDart).toHaveBeenLastCalledWith({ segment: 25, multiplier: 2 })
    expect(screen.getByRole('button', { name: 'Single' }).getAttribute('aria-pressed')).toBe('true')
    click('25')
    expect(onDart).toHaveBeenLastCalledWith({ segment: 25, multiplier: 1 })
  })

  it('Triple disables 25 and Bull', () => {
    render(<DartInput onDart={vi.fn()} />)
    click('Triple')
    expect((screen.getByRole('button', { name: 'Bull' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: '25' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('has no Undo button', () => {
    render(<DartInput onDart={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull()
  })
})

describe('HitMissPad', () => {
  it('calls the handlers and has no icons', () => {
    const onHit = vi.fn()
    const onMiss = vi.fn()
    const { container } = render(<HitMissPad onHit={onHit} onMiss={onMiss} />)
    click('Hit')
    click('Miss')
    expect(onHit).toHaveBeenCalledTimes(1)
    expect(onMiss).toHaveBeenCalledTimes(1)
    expect(container.querySelector('svg')).toBeNull()
  })
})

describe('DataTable', () => {
  const rows = [{ id: 'a', n: 'Anna', v: 3 }, { id: 'b', n: 'Bob', v: 5 }]
  it('renders headers, one tr per row and marks the highlighted row', () => {
    const { container } = render(
      <DataTable
        columns={[{ key: 'n', label: 'Name' }, { key: 'v', label: 'Turns', align: 'end' }]}
        rows={rows}
        rowKey={(r) => r.id}
        highlightRow={(r) => r.id === 'b'}
      />,
    )
    expect(screen.getByText('Name')).toBeTruthy()
    expect(screen.getByText('Turns')).toBeTruthy()
    expect(container.querySelectorAll('tbody tr').length).toBe(2)
    const trs = container.querySelectorAll('tbody tr')
    expect(trs[0].classList.contains('is-current')).toBe(false)
    expect(trs[1].classList.contains('is-current')).toBe(true)
  })
})

describe('DataTable onRowClick', () => {
  const rows = [{ id: 'a', n: 'Anna', v: 3 }, { id: 'b', n: 'Bob', v: 5 }]
  const columns = [{ key: 'n', label: 'Name' }, { key: 'v', label: 'Turns', align: 'end' as const }]

  it('gives each row a real button (first cell) that calls onRowClick with the row', () => {
    const onRowClick = vi.fn()
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={onRowClick} />)
    const btn = screen.getByRole('button', { name: 'Bob' })
    expect(btn.tagName).toBe('BUTTON')
    expect(btn.getAttribute('type')).toBe('button')
    fireEvent.click(btn)
    expect(onRowClick).toHaveBeenCalledTimes(1)
    expect(onRowClick).toHaveBeenCalledWith(rows[1])
  })

  it('tapping any other cell of the row also opens it, once', () => {
    const onRowClick = vi.fn()
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={onRowClick} />)
    fireEvent.click(screen.getByText('5'))
    expect(onRowClick).toHaveBeenCalledTimes(1)
    expect(onRowClick).toHaveBeenCalledWith(rows[1])
  })

  it('has no buttons without onRowClick', () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('DataTable squeeze', () => {
  it('rows tighten via a container query on the named game main container', () => {
    const data = readFileSync('src/ui/ds/components/data.css', 'utf8')
    const layout = readFileSync('src/ui/ds/components/layouts.css', 'utf8')
    expect(layout).toMatch(/\.game__main\s*{[^}]*container:\s*game-main\s*\/\s*size/)
    expect(data).toMatch(/@container game-main \(max-height:[^)]+\)\s*{[^@]*\.datatable__cell/)
  })
})
