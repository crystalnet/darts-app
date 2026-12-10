/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { x01PlayerDetail, x01PlayerDetails } from '../../../src/domain/playerDetail'
import { addX01Dart } from '../../../src/domain/x01'
import type { X01Game } from '../../../src/domain/types'

// CSS is read from disk: vitest returns empty text for CSS imports.
const css = (p: string) => readFileSync(join(__dirname, '../../../src/ui', p), 'utf8')
/** Declarations of every rule whose selector list ends in `sel` (a selector may be compound: `.a .b` ends in `.b`). */
const rulesFor = (src: string, sel: string): string[] =>
  [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].split(',').some((x) => x.trim().endsWith(sel)))
    .map((m) => m[2])
const minHeights = (rules: string[]) => rules.flatMap((r) => [...r.matchAll(/min-height:\s*([^;]+)/g)].map((m) => m[1].trim()))

describe('tap sizes', () => {
  it('tappable table rows are always at least --tap: no rule shrinks the row button', () => {
    const rules = rulesFor(css('ds/components/data.css'), 'datatable__rowbtn')
    expect(rules.length).toBeGreaterThan(0)
    expect(minHeights(rules)).toEqual(['var(--tap)'])
    // and not inside a container/media squeeze either
    const src = css('ds/components/data.css')
    for (const m of src.matchAll(/@(?:container|media)[^{]*\{/g)) {
      let depth = 1
      let i = m.index! + m[0].length
      for (; i < src.length && depth > 0; i++) depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0
      expect(src.slice(m.index!, i)).not.toContain('rowbtn')
    }
  })

  it('player strip and scoreboard cards are at least --tap high', () => {
    expect(rulesFor(css('ds/components/playerStrip.css'), 'pstrip__item').some((r) => /min-height:\s*var\(--tap\)/.test(r))).toBe(true)
    const sb = css('ds/components/scoreboard.css')
    expect(rulesFor(sb, 'scoreboard__card').some((r) => /min-height:\s*var\(--tap\)/.test(r))).toBe(true)
    expect(rulesFor(sb, 'scoreboard__mini').some((r) => /min-height:\s*var\(--tap\)/.test(r))).toBe(true)
  })
})

describe('X01 average on cards', () => {
  it('is hidden only by a container query on the strip mini, never by the game-main height', () => {
    const sb = css('ds/components/scoreboard.css')
    const queries = [...sb.matchAll(/@container\s+([\w-]+)[^{]*\{[^@]*?scoreboard__avg[^}]*\}/g)].map((m) => m[1])
    expect(queries).toEqual(['mini'])
    expect(sb).toMatch(/\.scoreboard__mini\s*\{[^}]*container:\s*mini\s*\/\s*inline-size/)
  })
})

describe('game and home spacing', () => {
  it('GameLayout separates bar, status, main and input with --space-section', () => {
    const rules = rulesFor(css('ds/components/layouts.css'), '.game')
    expect(rules.some((r) => /gap:\s*var\(--space-section\)/.test(r))).toBe(true)
  })

  it('the large top bar has top padding and --space-section below', () => {
    const rules = rulesFor(css('ds/molecules/molecules.css'), '.ds-topbar--large').join(' ')
    expect(rules).toMatch(/padding-top:\s*var\(--space-section\)/)
    expect(rules).toMatch(/margin-bottom:\s*var\(--space-section\)/)
  })
})

describe('x01PlayerDetails', () => {
  it('returns every player once, equal to the per-player helper', () => {
    let g: X01Game = {
      id: 'g', settings: { start: 301, doubleOut: true, doubleIn: false, legsToWin: 1 },
      playerIds: ['a', 'b'], throws: [], startedAt: '2026-01-01T00:00:00Z',
    }
    for (const d of [{ segment: 20, multiplier: 3 as const }, { segment: 1, multiplier: 1 as const }]) g = addX01Dart(g, d)
    const all = x01PlayerDetails(g)
    expect(Object.keys(all)).toEqual(['a', 'b'])
    expect(all.a).toEqual(x01PlayerDetail(g, 'a'))
    expect(all.a.dartsThrown).toBe(2)
  })
})
