/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Read stylesheets from disk: vitest returns empty text for CSS imports (even ?raw).
const ROOT = join(__dirname, '../../../src/ui')
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : []
  })
// Every stylesheet under src/ui as text, keyed by its path relative to src/ui.
const files: Record<string, string> = Object.fromEntries(
  cssFiles(ROOT).map((p) => [relative(ROOT, p).replaceAll('\\', '/'), readFileSync(p, 'utf8')]),
)
const TOKENS = 'ds/tokens.css'
const tokens = files[TOKENS]
const defs = (src: string) => new Set([...src.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))

// base.css may zero --dur-* inside a prefers-reduced-motion block; anything else it redefines is a clash.
const withoutReducedMotionDurations = (src: string) =>
  src.replace(/@media\s*\(prefers-reduced-motion[^)]*\)\s*\{[\s\S]*?\n\}/g, (block) =>
    block.replace(/--dur-[\w-]+\s*:[^;]*;/g, ''),
  )

describe('design tokens', () => {
  it('defines every var() it uses', () => {
    const tokenDefs = defs(tokens)
    const missing: string[] = []
    for (const [p, src] of Object.entries(files)) {
      const local = defs(src)
      for (const m of src.matchAll(/var\(\s*(--[\w-]+)/g)) {
        if (!tokenDefs.has(m[1]) && !local.has(m[1])) missing.push(`${p}: ${m[1]} (define it in ds/tokens.css)`)
      }
    }
    expect(missing).toEqual([])
  })

  it('only tokens.css defines global :root variables', () => {
    // Screen CSS loads after tokens.css; a redefinition would shadow the token at runtime.
    const tokenDefs = defs(tokens)
    const clashes = Object.entries(files)
      .filter(([p]) => p !== TOKENS)
      .map(([p, src]) => [p, p === 'ds/base.css' ? withoutReducedMotionDurations(src) : src] as const)
      .flatMap(([p, src]) => [...defs(src)].filter((v) => tokenDefs.has(v)).map((v) => `${p}: ${v}`))
    expect(clashes).toEqual([])
  })

  it('has no hex colours outside tokens.css', () => {
    const offenders = Object.entries(files)
      .filter(([p, src]) => p !== TOKENS && /#[0-9a-f]{3,8}\b/i.test(src))
      .map(([p]) => p)
    expect(offenders).toEqual([])
  })

  it('pins the spec colour values', () => {
    const val = (name: string) => new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(tokens)?.[1].trim()
    // roles alias a --c-* raw value, so resolve one level
    const resolve = (name: string) => {
      const v = val(name)
      const ref = v && /^var\((--[\w-]+)\)$/.exec(v)
      return ref ? val(ref[1]) : v
    }
    expect(resolve('--surface')).toBe('#0f1511')
    expect(resolve('--primary')).toBe('#7fdb9c')
    expect(resolve('--board-green')).toBe('#1f8a4c')
    expect(resolve('--board-red')).toBe('#d23a2f')
  })

  it('defines the event roles, weights and play timings', () => {
    const d = defs(tokens)
    const needed = ['--success', '--on-success', '--penalty', '--on-penalty', '--highlight', '--on-highlight', '--info',
      '--fw-regular', '--fw-medium', '--fw-bold', '--fw-heavy', '--dur-turn-hold', '--dur-message', '--dur-transition']
    expect(needed.filter((n) => !d.has(n))).toEqual([])
    expect(d.has('--bust')).toBe(false)
  })

  it('reduced motion zeroes transitions only', () => {
    const block = /@media\s*\(prefers-reduced-motion[^)]*\)\s*\{[\s\S]*?\n\}/.exec(files['ds/base.css'])?.[0] ?? ''
    expect(block).toMatch(/--dur-transition:\s*0ms/)
    expect(block).not.toMatch(/--dur-turn-hold/)
    expect(block).not.toMatch(/--dur-message/)
  })
})

describe('no hex colours in TypeScript sources', () => {
  const tsFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? tsFiles(p) : /\.tsx?$/.test(p) ? [p] : []
    })
  // No exclusions: every .ts/.tsx under src/ui must take colours from tokens (CSS variables).
  it('has no hex colour literals in src/ui/**/*.{ts,tsx}', () => {
    const offenders = tsFiles(ROOT)
      .filter((p) => /#[0-9a-f]{3,8}\b/i.test(readFileSync(p, 'utf8')))
      .map((p) => relative(ROOT, p).replaceAll('\\', '/'))
    expect(offenders).toEqual([])
  })
})

describe('layout CSS pins (jsdom cannot compute layout)', () => {
  it('base.css sets color-scheme: dark so native scrollbars match the theme', () => {
    expect(files['ds/base.css']).toMatch(/color-scheme:\s*dark/)
  })
  it('stat tiles can shrink: minmax(0, 1fr) columns, min-width 0, number scales by container width', () => {
    expect(files['screens/stats.css']).toMatch(/\.stats__tiles\s*\{[^}]*minmax\(0,\s*1fr\)/)
    expect(files['ds/molecules/molecules.css']).toMatch(/\.stat-tile\s*\{[^}]*min-width:\s*0/)
    expect(files['ds/molecules/molecules.css']).toMatch(/\.stat-tile\s*\{[^}]*container-type:\s*inline-size/)
    expect(files['ds/molecules/molecules.css']).toMatch(/\.stat-tile \.big-number\s*\{[^}]*font-size:\s*clamp\([^;]*cqi/)
    expect(files['ds/molecules/molecules.css']).not.toMatch(/text-overflow:\s*ellipsis/) // a number is never truncated
  })
  it('checkout aim board sizes by the space left, with no container-query step thresholds', () => {
    const aim = files['ds/components/checkout-aim.css']
    expect(aim).not.toMatch(/@container/)
    expect(aim).toMatch(/\.aim\s*\{[^}]*flex:\s*1 1 0/)
    expect(aim).toMatch(/\.aim \.dartboard\s*\{[^}]*height:\s*100%/)
  })
})
