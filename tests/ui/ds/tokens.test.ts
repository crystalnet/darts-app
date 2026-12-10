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
// Legacy stylesheets, removed in A15.
const isLegacy = (p: string) => p === 'styles.css' || p.startsWith('styles/')
const defs = (src: string) => new Set([...src.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))

describe('design tokens', () => {
  it('defines every var() it uses', () => {
    const tokenDefs = defs(tokens)
    // Legacy files share vars declared across the legacy set until A15 removes them.
    const legacyDefs = new Set(
      Object.entries(files)
        .filter(([p]) => isLegacy(p))
        .flatMap(([, src]) => [...defs(src)]),
    )
    const missing: string[] = []
    for (const [p, src] of Object.entries(files)) {
      const local = defs(src)
      for (const m of src.matchAll(/var\(\s*(--[\w-]+)/g)) {
        const ok = tokenDefs.has(m[1]) || local.has(m[1]) || (isLegacy(p) && legacyDefs.has(m[1]))
        if (!ok) missing.push(`${p}: ${m[1]}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('legacy files do not redefine any tokens.css variable', () => {
    // styles.css loads after tokens.css, so a clash would shadow the new value at runtime.
    const tokenDefs = defs(tokens)
    const clashes = Object.entries(files)
      .filter(([p]) => isLegacy(p))
      .flatMap(([p, src]) => [...defs(src)].filter((v) => tokenDefs.has(v)).map((v) => `${p}: ${v}`))
    expect(clashes).toEqual([])
  })

  it('has no hex colours outside tokens.css', () => {
    const offenders = Object.entries(files)
      .filter(([p, src]) => p !== TOKENS && !isLegacy(p) && /#[0-9a-f]{3,8}\b/i.test(src))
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
