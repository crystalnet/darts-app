/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '../../../src/ui')
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : []
  })

const SPACING_PROP = /(?:^|[;{\s])(gap|row-gap|column-gap|padding[\w-]*|margin[\w-]*)\s*:\s*([^;}]+)/g

/** Every spacing declaration in a stylesheet as [property, value]. */
const spacingDecls = (src: string): Array<[string, string]> =>
  [...src.matchAll(SPACING_PROP)].map((m) => [m[1], m[2].trim()])

const UNITS = 'px|rem|em|%|dvh|svh|lvh|vh|vw|vmin|vmax|cqw|cqh|cqi|cqb|cqmin|cqmax|pt|pc|cm|mm|in|lh|rlh|ex|ch'
const RAW_LENGTH = new RegExp(`(?<![\\w.-])-?\\d*\\.?\\d+(?:${UNITS})(?![a-z])`)

/** Contents of every balanced `fn(...)` call in value (outermost only). */
function calls(value: string, fn: string): string[] {
  const out: string[] = []
  for (const m of value.matchAll(new RegExp(`${fn}\\(`, 'g'))) {
    let depth = 1
    let i = m.index! + m[0].length
    const start = i
    for (; i < value.length && depth > 0; i++) depth += value[i] === '(' ? 1 : value[i] === ')' ? -1 : 0
    out.push(value.slice(start, i - 1))
  }
  return out
}

/** Problems with one declaration, or an empty list. Fallbacks inside var(--x, fallback) are checked too. */
function spacingProblems(file: string, prop: string, value: string): string[] {
  const out: string[] = []
  const where = `${file}: ${prop}: ${value}`
  const inDs = file.startsWith('ds/')
  const inAtoms = file.startsWith('ds/atoms/')
  // env() is allowed whole (safe-area insets); var() is checked by name, then its fallback is checked like a value
  let rest = value
  for (const e of calls(value, 'env')) rest = rest.replace(`env(${e})`, '')
  for (const v of calls(rest, 'var')) {
    const [name, ...fb] = v.split(',')
    const n = name.trim()
    if (!/^--(space|sp)-/.test(n)) out.push(`${where} uses ${n}; use a --space-* token`)
    else if (/^--sp-1$/.test(n) && !inDs) out.push(`${where} uses ${n}; --sp-1 is only for ds/ parts, use --space-tight here`)
    else if (/^--sp-[2-6]$/.test(n) && !inAtoms) {
      out.push(`${where} uses ${n}; use the matching --space-* token (--space-tight/group/screen/section)`)
    }
    if (fb.length) out.push(...spacingProblems(file, prop, fb.join(',').trim()).map((p) => `${p} (in var() fallback)`))
    rest = rest.replace(`var(${v})`, '')
  }
  if (RAW_LENGTH.test(rest)) {
    out.push(`${where} uses a raw length; use var(--space-screen|section|group|tight) (or --sp-1 in ds/)`)
  }
  return out
}

describe('spacing guard', () => {
  it('uses only spacing tokens, 0, auto, env() in gap/padding/margin across src/ui CSS', () => {
    const problems = cssFiles(ROOT)
      .filter((p) => !p.endsWith('tokens.css'))
      .flatMap((p) => {
        const rel = relative(ROOT, p).replaceAll('\\', '/')
        return spacingDecls(readFileSync(p, 'utf8')).flatMap(([prop, v]) => spacingProblems(rel, prop, v))
      })
    expect(problems).toEqual([])
  })

  it('defines the four semantic spacing tokens on the scale', () => {
    const tokens = readFileSync(join(ROOT, 'ds/tokens.css'), 'utf8')
    for (const [name, step] of [['screen', 4], ['section', 5], ['group', 3], ['tight', 2]] as const) {
      expect(tokens).toMatch(new RegExp(`--space-${name}:\\s*var\\(--sp-${step}\\)`))
    }
  })

  describe('self-test', () => {
    it('rejects raw lengths and unknown vars, accepts tokens', () => {
      expect(spacingProblems('x.css', 'gap', '12px')[0]).toMatch(/x\.css.*--space-/)
      expect(spacingProblems('x.css', 'padding', '1px var(--space-tight)')).toHaveLength(1)
      expect(spacingProblems('x.css', 'margin', '0 auto')).toEqual([])
      expect(spacingProblems('x.css', 'padding-top', 'env(safe-area-inset-top)')).toEqual([])
      expect(spacingProblems('x.css', 'padding-top', 'env(safe-area-inset-top, 0px)')).toEqual([])
      expect(spacingProblems('x.css', 'gap', 'calc(var(--space-tight) * 2)')).toEqual([])
      expect(spacingProblems('x.css', 'gap', 'var(--foo)')).toHaveLength(1)
    })
    it('rejects every length unit, percentages and negatives', () => {
      for (const v of ['10%', '10% auto', '5dvh', '2cqw', '1vh', '3svh', '2lvh', '4cqh', '1cqi', '1cqb', '2pt', '1cm', '3mm', '1.5lh', '1rlh', '2ex', '2ch', '-4px', '0.5rem', 'var(--space-tight) 8px']) {
        expect(spacingProblems('x.css', 'padding', v), v).toHaveLength(1)
      }
      expect(spacingProblems('x.css', 'margin-inline', '-4px')).toHaveLength(1)
      expect(spacingProblems('x.css', 'margin', '-var(--space-tight)')).toEqual([])
      expect(spacingProblems('x.css', 'margin', 'calc(-1 * var(--space-tight))')).toEqual([])
    })
    it('checks var() fallbacks', () => {
      expect(spacingProblems('x.css', 'gap', 'var(--space-tight, 8px)')).toHaveLength(1)
      expect(spacingProblems('x.css', 'gap', 'var(--space-tight, var(--space-group))')).toEqual([])
      expect(spacingProblems('x.css', 'gap', 'var(--space-tight, 0)')).toEqual([])
    })
    it('--sp-1 only in ds/, --sp-2..6 only in ds/atoms/', () => {
      expect(spacingProblems('screens/a.css', 'gap', 'var(--sp-1)')[0]).toMatch(/only for ds/)
      expect(spacingProblems('ds/molecules/a.css', 'gap', 'var(--sp-1)')).toEqual([])
      expect(spacingProblems('ds/atoms/a.css', 'gap', 'var(--sp-1)')).toEqual([])
      expect(spacingProblems('ds/molecules/a.css', 'gap', 'var(--sp-3)')).toHaveLength(1)
      expect(spacingProblems('screens/a.css', 'gap', 'var(--sp-3)')).toHaveLength(1)
      expect(spacingProblems('ds/atoms/a.css', 'gap', 'var(--sp-3)')).toEqual([])
    })
    it('finds declarations but not custom properties', () => {
      expect(spacingDecls('.a { gap: 4px; --x-margin: 3px; margin-top: 0 }')).toEqual([['gap', '4px'], ['margin-top', '0']])
    })
  })
})
