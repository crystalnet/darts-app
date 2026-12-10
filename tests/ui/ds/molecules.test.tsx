import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Banner, DartChip, EmptyNote, Field, ListRow, ModPills, PlayerRow, Segmented, SettingRow, Stack, StatTile, StatusRow, TopBar } from '../../../src/ui/ds/molecules'

afterEach(cleanup)

describe('molecules', () => {
  it('TopBar calls onBack; no back button without it', () => {
    const onBack = vi.fn()
    const { rerender } = render(<TopBar title="Setup" onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalled()
    rerender(<TopBar title="Setup" />)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    // no empty side column: the title is the first child, so it starts at the normal left padding
    expect(document.querySelector('.ds-topbar')!.firstElementChild!.tagName).toBe('H1')
  })

  it('Segmented selects by tonal fill, no checkmark', () => {
    const onChange = vi.fn()
    const { container } = render(
      <Segmented label="Start" value={301} onChange={onChange} options={[{ value: 301, label: '301' }, { value: 501, label: '501' }]} />,
    )
    fireEvent.click(screen.getByRole('radio', { name: '501' }))
    expect(onChange).toHaveBeenCalledWith(501)
    expect(screen.getByRole('radio', { name: '301' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: '501' }).getAttribute('aria-checked')).toBe('false')
    expect(container.querySelector('svg')).toBeNull()
  })

  it('ModPills marks the selected pill', () => {
    const onChange = vi.fn()
    render(<ModPills value={2} onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Double' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Single' }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Triple' }))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('Banner bust is an alert, others status', () => {
    const { rerender } = render(<Banner tone="bust">Bust</Banner>)
    expect(screen.getByRole('alert')).toBeTruthy()
    rerender(<Banner tone="info">Hi</Banner>)
    expect(screen.getByRole('status')).toBeTruthy()
  })

  it('Banner other tones are status', () => {
    for (const tone of ['pass', 'checkout'] as const) {
      const { unmount } = render(<Banner tone={tone}>x</Banner>)
      expect(screen.getByRole('status').className).toContain(`banner--${tone}`)
      unmount()
    }
  })

  it('Segmented: roving tabindex and arrow keys move + select', () => {
    const onChange = vi.fn()
    render(
      <Segmented label="Start" value={301} onChange={onChange} options={[{ value: 301, label: '301' }, { value: 501, label: '501' }]} />,
    )
    expect(screen.getByRole('radio', { name: '301' }).getAttribute('tabindex')).toBe('0')
    expect(screen.getByRole('radio', { name: '501' }).getAttribute('tabindex')).toBe('-1')
    fireEvent.keyDown(screen.getByRole('radio', { name: '301' }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(501)
    fireEvent.keyDown(screen.getByRole('radio', { name: '301' }), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(501) // wraps
  })

  it('SettingRow is one native switch button; click toggles once', () => {
    const onChange = vi.fn()
    render(<SettingRow label="Double out" checked={false} onChange={onChange} />)
    expect(screen.getAllByRole('switch')).toHaveLength(1)
    const sw = screen.getByRole('switch', { name: 'Double out' })
    expect(sw.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(sw)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(true)
    // A native <button> gets Space/Enter activation from the browser (jsdom doesn't synthesise it).
    expect(sw.tagName).toBe('BUTTON')
    expect(sw.getAttribute('type')).toBe('button')
    expect(sw.querySelector('button')).toBeNull()
  })

  it('PlayerRow shows order, name, Me and edit', () => {
    const onEdit = vi.fn()
    const onClick = vi.fn()
    render(<PlayerRow order={2} name="Anna" isMe selected onEdit={onEdit} onClick={onClick} />)
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText('Me')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit Anna' }))
    expect(onEdit).toHaveBeenCalled()
    const main = screen.getByRole('button', { name: /^2/ })
    expect(main.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(main)
    expect(onClick).toHaveBeenCalled()
  })

  it('PlayerRow without handlers has no buttons', () => {
    render(<PlayerRow name="Bob" />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('StatTile shows label, value and Best', () => {
    const { rerender } = render(<StatTile label="Average" value="45.2" best />)
    expect(screen.getByText('Average')).toBeTruthy()
    expect(screen.getByText('45.2')).toBeTruthy()
    expect(screen.getByText('Best')).toBeTruthy()
    rerender(<StatTile label="Average" value="45.2" />)
    expect(screen.queryByText('Best')).toBeNull()
  })

  it('DartChip uses dartLabel', () => {
    const { rerender } = render(<DartChip dart={{ segment: 20, multiplier: 3 }} />)
    expect(screen.getByText('T20')).toBeTruthy()
    rerender(<DartChip dart={{ segment: 0, multiplier: 0 }} />)
    expect(screen.getByText('Miss')).toBeTruthy()
  })

  it('ListRow is a button only with onClick', () => {
    const onClick = vi.fn()
    const { rerender } = render(<ListRow title="Game" meta="today" trailing="501" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('today')).toBeTruthy()
    expect(screen.getByText('501')).toBeTruthy()
    rerender(<ListRow title="Game" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Game' }))
    expect(onClick).toHaveBeenCalled()
    rerender(<ListRow title="Game" onClick={onClick} selected />)
    const sel = screen.getByRole('button', { name: 'Game' })
    expect(sel.getAttribute('aria-pressed')).toBe('true')
    expect(sel.className).toContain('is-selected')
  })

  it('Field labels its control group and shows errors', () => {
    render(
      <Field label="Mode" error="Required">
        <button type="button">x</button>
      </Field>,
    )
    expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe('Required')
  })

  it('EmptyNote renders; loading is a busy status', () => {
    const { rerender } = render(<EmptyNote>Nothing yet</EmptyNote>)
    expect(screen.getByText('Nothing yet')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
    rerender(<EmptyNote loading>Loading</EmptyNote>)
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true')
  })

  it('Stack and StatusRow render their children inside the ds wrapper', () => {
    const { container } = render(
      <Stack>
        <StatusRow>
          <span>Double out</span>
        </StatusRow>
        <p>Below</p>
      </Stack>,
    )
    const stack = container.querySelector('.ds-stack')!
    expect(stack.textContent).toBe('Double outBelow')
    expect(stack.querySelector('.ds-statusrow')!.textContent).toBe('Double out')
    expect(stack.children).toHaveLength(2)
  })
})
