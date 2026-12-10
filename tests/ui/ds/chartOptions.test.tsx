import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const seen: { options: { scales: { y: { beginAtZero: boolean } } } }[] = []
vi.mock('react-chartjs-2', () => ({
  Line: (p: { options: never }) => (seen.push({ options: p.options }), null),
  Bar: (p: { options: never }) => (seen.push({ options: p.options }), null),
}))

import { Chart } from '../../../src/ui/ds/components/Chart'

const beginAtZero = (kind: 'line' | 'bar', data: number[]) => {
  seen.length = 0
  render(<Chart kind={kind} label="x" labels={data.map(String)} data={data} />)
  return seen[0].options.scales.y.beginAtZero
}

describe('Chart y axis', () => {
  it('a line with varying values keeps its natural range', () => {
    expect(beginAtZero('line', [40, 45])).toBe(false)
  })
  it('a line of all zeros starts at zero (else Chart.js draws -1..1)', () => {
    expect(beginAtZero('line', [0, 0])).toBe(true)
  })
  it('a bar always starts at zero', () => {
    expect(beginAtZero('bar', [40, 45])).toBe(true)
  })
})
