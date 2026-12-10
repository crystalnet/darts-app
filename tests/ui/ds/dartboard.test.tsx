import { describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RADII_MM, segmentAngle, segmentColours } from '../../../src/ui/ds/components/dartboard/geometry';
import { checkoutHighlights } from '../../../src/ui/ds/components/dartboard/checkoutMarks';
import Dartboard from '../../../src/ui/ds/components/dartboard/Dartboard';

describe('dartboard geometry', () => {
  it('places 20 at the top and 6 at the right', () => {
    expect(segmentAngle(20)).toBe(-90);
    expect(segmentAngle(6)).toBe(0);
  });
  it('colours segments alternately', () => {
    expect(segmentColours(20)).toEqual({ single: 'black', ring: 'red' });
    expect(segmentColours(1)).toEqual({ single: 'sisal', ring: 'green' });
  });
  it('keeps real board proportions', () => {
    expect(Math.abs(RADII_MM.doubleOut / RADII_MM.trebleOut - 170 / 107)).toBeLessThan(1e-9);
  });
});

describe('checkoutHighlights', () => {
  it('numbers the route tags', () => {
    expect(checkoutHighlights([{ segment: 19, multiplier: 3 }, { segment: 12, multiplier: 2 }])).toEqual([
      { n: 19, ring: 'T', tag: 1 },
      { n: 12, ring: 'D', tag: 2 },
    ]);
  });
  it('maps bulls', () => {
    expect(checkoutHighlights([{ segment: 25, multiplier: 1 }, { segment: 25, multiplier: 2 }])).toEqual([
      { n: 25, ring: 'S', tag: 1 },
      { n: 25, ring: 'D', tag: 2 },
    ]);
  });
});

describe('Dartboard', () => {
  it('lights exactly one element for D16', () => {
    const { container } = render(<Dartboard size={300} highlights={[{ n: 16, ring: 'D' }]} />);
    const lit = container.querySelectorAll('.is-lit');
    expect(lit).toHaveLength(1);
    expect(lit[0].getAttribute('aria-label')).toContain('D16');
    expect(container.querySelector('svg')?.getAttribute('role')).toBe('img');
    cleanup();
  });
  it('lights both bulls for S, only the inner bull for D', () => {
    const a = render(<Dartboard size={100} highlights={[{ n: 25, ring: 'S' }]} />);
    expect(a.container.querySelectorAll('.is-lit')).toHaveLength(2);
    a.unmount();
    const b = render(<Dartboard size={100} highlights={[{ n: 25, ring: 'D' }]} />);
    const lit = b.container.querySelectorAll('.is-lit');
    expect(lit).toHaveLength(1);
    expect(lit[0].getAttribute('aria-label')).toBe('Bull');
  });
  it('lights both single bands for ring S', () => {
    const { container } = render(<Dartboard size={100} highlights={[{ n: 20, ring: 'S' }]} />);
    expect(container.querySelectorAll('.is-lit')).toHaveLength(2);
  });
  it('renders tag markers and numbers', () => {
    const { container } = render(<Dartboard size={300} highlights={checkoutHighlights([{ segment: 19, multiplier: 3 }, { segment: 12, multiplier: 2 }])} />);
    expect(container.querySelectorAll('.db-tag')).toHaveLength(2);
    expect(container.querySelectorAll('.db-num')).toHaveLength(20);
  });
  it('omits numbers and trims the viewBox when numbers is false', () => {
    const { container } = render(<Dartboard size={92} numbers={false} />);
    expect(container.querySelectorAll('.db-num')).toHaveLength(0);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('-174 -174 348 348');
  });
  it('draws the glow in a layer after the cells', () => {
    const { container } = render(<Dartboard size={100} glow numbers={false} highlights={[{ n: 16, ring: 'D' }]} />);
    expect(container.querySelectorAll('.is-lit')).toHaveLength(1);
    const layer = container.querySelector('.db-glow-layer');
    expect(layer?.querySelectorAll('.db-glow')).toHaveLength(1);
    expect(layer?.previousElementSibling?.classList.contains('db-cell')).toBe(true);
  });
});
