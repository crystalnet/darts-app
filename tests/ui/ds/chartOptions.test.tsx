import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const seen: { kind: string; options: { scales: { y: { beginAtZero: boolean } } } }[] = []
vi.mock('react-chartjs-2', () => ({
  Line: (p: { options: never }) => (seen.push({ kind: 'line', options: p.options }), null),
  Bar: (p: { options: never }) => (seen.push({ kind: 'bar', options: p.options }), null),
}))

import { Chart } from '../../../src/ui/ds/components/Chart'

describe('Chart', () => {
  it.each(['line', 'bar'] as const)('%s chart starts its y axis at zero', (kind) => {
    seen.length = 0
    render(<Chart kind={kind} label="x" labels={['a']} data={[0]} />)
    expect(seen[0].kind).toBe(kind)
    expect(seen[0].options.scales.y.beginAtZero).toBe(true)
  })
})
