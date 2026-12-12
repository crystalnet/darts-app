/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Dead-part report: fails when a ds part, Button variant/size, icon or token has no user.
// Allow-lists below carry a reason; an entry that becomes used (or disappears) must be removed (see "stale" checks).
const SRC = join(__dirname, '../../../src')
const DS = join(SRC, 'ui/ds')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const read = (p: string) => readFileSync(p, 'utf8')
const files = walk(SRC).map((path) => ({ path, text: read(path) }))
const inDs = (p: string) => p.startsWith(DS + '/')
const code = files.filter((f) => /\.tsx?$/.test(f.path))
// True when the file imports `name` (named or default import); plain word matches would hit comments and JSX text.
const has = (text: string, name: string) =>
  new RegExp(`import\\s+(?:type\\s+)?(?:${name}\\b|[\\w\\s,*]*\\{[^}]*\\b${name}\\b[^}]*\\})`).test(text)

const PLAN2 = 'used by the play screen (plan 2)'
const ALLOW_EXPORTS: Record<string, string> = {
  MOTION: PLAN2,
  prefersReducedMotion: PLAN2,
}
const ALLOW_TOKENS: Record<string, string> = Object.fromEntries(
  [
    '--success', '--on-success', '--highlight', '--on-highlight', '--info',
    '--fw-regular', '--dur-turn-hold', '--dur-message', '--dur-transition',
  ].map((t) => [t, PLAN2]),
)

// ---- exports ----
type Exp = { name: string; file: string }
const dsFiles = code.filter((f) => inDs(f.path) && !/\/index\.ts$/.test(f.path))
const exportsOf: Exp[] = dsFiles.flatMap((f) =>
  [...f.text.matchAll(/^export (?:default )?(?:function|const|class) (\w+)/gm)].map((m) => ({ name: m[1], file: f.path })),
)
function deadExports(): string[] {
  const liveFiles = new Set<string>()
  let changed = true
  // A ds file is live once one of its exports is referenced by a non-ds file or a live ds file (barrels ignored).
  while (changed) {
    changed = false
    for (const e of exportsOf) {
      if (liveFiles.has(e.file)) continue
      const used = code.some(
        (f) => f.path !== e.file && !/\/index\.ts$/.test(f.path) && (!inDs(f.path) || liveFiles.has(f.path)) && has(f.text, e.name),
      )
      if (used) (liveFiles.add(e.file), (changed = true))
    }
  }
  return exportsOf
    .filter((e) => !code.some((f) => f.path !== e.file && !/\/index\.ts$/.test(f.path) && (!inDs(f.path) || liveFiles.has(f.path)) && has(f.text, e.name)))
    .map((e) => e.name)
}

// ---- Button ----
const buttonSrc = read(join(DS, 'atoms/Button.tsx'))
const variants = [...(/type ButtonVariant =([^\n]+)/.exec(buttonSrc)?.[1] ?? '').matchAll(/'([\w-]+)'/g)].map((m) => m[1])
const sizes = [...(/size\?: ([^\n]+)/.exec(buttonSrc)?.[1] ?? '').matchAll(/'([\w-]+)'/g)].map((m) => m[1])
// String literals inside every `prop="x"` or `prop={ ... }` in code other than Button itself.
const literalsOf = (prop: string) =>
  code.filter((f) => !f.path.endsWith('atoms/Button.tsx')).flatMap((f) =>
    [...f.text.matchAll(new RegExp(`\\b${prop}(?:=|: )("[^"]*"|\\{[^}]*\\}|'[^']*')`, 'g'))].flatMap((m) =>
      [...m[1].matchAll(/['"]([\w-]+)['"]/g)].map((l) => l[1]),
    ),
  )

// ---- icons ----
const iconSrc = read(join(DS, 'atoms/Icon.tsx'))
const iconNames = [...(/const ICONS = \{([\s\S]*?)\n\}/.exec(iconSrc)?.[1] ?? '').matchAll(/^\s+(\w+),/gm)].map((m) => m[1])
const iconUsers = code.filter((f) => !f.path.endsWith('atoms/Icon.tsx'))
// Icon names appear as icon=/name=/icon: props or in objects keyed by something icon-like.
const iconLiterals = new Set(
  iconUsers.flatMap((f) =>
    [...f.text.matchAll(/\b(?:\w*[iI]con\w*|name)\s*(?:=|:)\s*(\{[^}]*\}|"[^"]*"|'[^']*')/g)].flatMap((m) =>
      [...m[1].matchAll(/['"](\w+)['"]/g)].map((l) => l[1]),
    ),
  ),
)

// ---- tokens ----
const tokensCss = read(join(DS, 'tokens.css'))
const tokenNames = [...tokensCss.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1])
const usesVar = (text: string, t: string) => new RegExp(`var\\(${t}[,)\\s]`).test(text)
function deadTokens(): string[] {
  const outside = files.filter((f) => !f.path.endsWith('tokens.css')).map((f) => f.text).join('\n')
  const used = new Set(tokenNames.filter((t) => usesVar(outside, t)))
  // Layer-1 raw colours (--c-*) count as used when any layer-2 role references them.
  const roles = tokensCss.slice(tokensCss.indexOf('Layer 2'))
  for (const t of tokenNames) if (t.startsWith('--c-') && usesVar(roles, t)) used.add(t)
  return tokenNames.filter((t) => !used.has(t))
}

describe('dead-part report', () => {
  it('every exported ds part is imported outside ds/ (or by a used ds file)', () => {
    const dead = deadExports()
    expect(dead.filter((n) => !(n in ALLOW_EXPORTS))).toEqual([])
    expect(Object.keys(ALLOW_EXPORTS).filter((n) => !dead.includes(n)), 'stale export allow-list entries').toEqual([])
  })

  it('every Button variant and size is used', () => {
    expect(variants.length).toBeGreaterThan(0)
    expect(sizes.length).toBeGreaterThan(0)
    const usedVariants = new Set(literalsOf('variant'))
    const usedSizes = new Set([...literalsOf('size'), 'm']) // 'm' is the default
    expect(variants.filter((v) => !usedVariants.has(v))).toEqual([])
    expect(sizes.filter((s) => !usedSizes.has(s))).toEqual([])
  })

  it('every icon name is used', () => {
    expect(iconNames.length).toBeGreaterThan(0)
    expect(iconNames.filter((n) => !iconLiterals.has(n))).toEqual([])
  })

  it('every token is used', () => {
    const dead = deadTokens()
    expect(dead.filter((t) => !(t in ALLOW_TOKENS))).toEqual([])
    expect(Object.keys(ALLOW_TOKENS).filter((t) => !dead.includes(t)), 'stale token allow-list entries').toEqual([])
  })

  it('scans the real tree', () => {
    expect(relative(SRC, DS)).toBe('ui/ds')
    expect(exportsOf.length).toBeGreaterThan(20)
    expect(tokenNames.length).toBeGreaterThan(40)
  })
})
