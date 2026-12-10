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

/** Problems with one declaration, or an empty list. */
function spacingProblems(file: string, prop: string, value: string): string[] {
  // var(...) and env(...) are judged separately; what remains must carry no length unit
  const rest = value.replace(/var\([^)]*\)/g, '').replace(/env\([^)]*\)/g, '')
  const out: string[] = []
  if (/\d*\.?\d+(px|rem|em|%|vh|vw|vmin|vmax|ch)\b/.test(rest)) {
    out.push(`${file}: ${prop}: ${value} uses a raw length; use var(--space-screen|section|group|tight) (or --sp-1 in ds/atoms)`)
  }
  for (const m of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
    const v = m[1]
    if (!/^--(space|sp)-/.test(v)) out.push(`${file}: ${prop}: ${value} uses ${v}; use a --space-* token`)
    // --sp-2..6 have semantic names; the raw scale is only for finer steps inside ds/atoms
    else if (/^--sp-[2-6]$/.test(v) && !file.startsWith('ds/atoms/')) {
      out.push(`${file}: ${prop}: ${value} uses ${v}; use the matching --space-* token (--space-tight/group/screen/section)`)
    }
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
      expect(spacingProblems('x.css', 'padding', '1px var(--sp-1)')).toHaveLength(1)
      expect(spacingProblems('x.css', 'margin', '0 auto')).toEqual([])
      expect(spacingProblems('x.css', 'padding-top', 'env(safe-area-inset-top)')).toEqual([])
      expect(spacingProblems('x.css', 'gap', 'calc(var(--space-tight) * 2)')).toEqual([])
      expect(spacingProblems('x.css', 'gap', 'var(--foo)')).toHaveLength(1)
      expect(spacingProblems('ds/molecules/a.css', 'gap', 'var(--sp-3)')).toHaveLength(1)
      expect(spacingProblems('ds/atoms/a.css', 'gap', 'var(--sp-3)')).toEqual([])
    })
    it('finds declarations but not custom properties', () => {
      expect(spacingDecls('.a { gap: 4px; --x-margin: 3px; margin-top: 0 }')).toEqual([['gap', '4px'], ['margin-top', '0']])
    })
  })
})
