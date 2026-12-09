import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Banner, ModPills, Segmented, TopBar } from '../../../src/ui/ds/molecules'

describe('molecules', () => {
  it('TopBar calls onBack; no back button without it', () => {
    const onBack = vi.fn()
    const { rerender } = render(<TopBar title="Setup" onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalled()
    rerender(<TopBar title="Setup" />)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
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
})
