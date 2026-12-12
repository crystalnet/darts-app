/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Screens, shared components and other app files outside ds/ must compose ds/ parts;
// no raw controls, inline styling or foreign CSS.
const UI = join(__dirname, '../../../src/ui')
const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p, ext) : ext.test(p) ? [p] : []
  })
const rel = (p: string) => relative(UI, p).replaceAll('\\', '/')

/** Source without comments. A `//` or `/*` inside a quoted string is kept. */
const stripComments = (src: string): string => {
  let out = ''
  let quote = ''
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quote) {
      out += c
      if (c === '\\') out += src[++i] ?? ''
      else if (c === quote) quote = ''
      // plain quotes cannot span lines (JSX text may hold a lone apostrophe); template literals can
      else if (c === '\n' && quote !== '`') quote = ''
    } else if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++
      out += '\n'
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 1
    } else {
      if (c === '"' || c === "'" || c === '`') quote = c
      out += c
    }
  }
  return out
}
const code = (p: string) => stripComments(readFileSync(p, 'utf8'))

/** Inner text of every `style={{ ... }}`, found by balanced braces (so `${p}` in a template literal is fine). */
const styleObjects = (src: string): string[] => {
  const found: string[] = []
  for (const m of src.matchAll(/style=\{\{/g)) {
    let depth = 2
    let i = m.index! + m[0].length
    const start = i
    for (; i < src.length && depth > 0; i++) {
      if (src[i] === '{') depth++
      else if (src[i] === '}') depth--
    }
    found.push(src.slice(start, i - 2))
  }
  return found
}
// Inline style props that set look or size; layout must come from ds parts or token-only CSS.
const STYLE_PROPS =
  /\b(color|background\w*|border\w*|fontSize|font\w*|margin\w*|padding\w*|width|height|minWidth|maxWidth|minHeight|maxHeight)\s*[:,}]/
/**
 * True when a style object sets a forbidden prop, including shorthand `{ color }`.
 * CSS custom properties (`'--x': v`, `['--x' as string]: v`) are allowed: they only feed token-only CSS.
 */
const badStyle = (inner: string): boolean => {
  const withoutCustom = inner.replace(/(\[\s*)?['"`]--[^'"`]*['"`](\s*as\s+\w+\s*\])?\s*:\s*[^,]*/g, '')
  return STYLE_PROPS.test(`${withoutCustom}}`)
}

// Screens, shared components and any other app-level tsx outside ds/.
const files = walk(UI, /\.tsx$/).filter((f) => !rel(f).startsWith('ds/'))

const RAW: Record<string, string> = {
  button: 'Button or IconButton (ds/atoms)',
  input: 'TextInput, SettingRow or Field (ds/atoms, ds/molecules)',
  select: 'Segmented or a ds sheet list (ds/molecules, ds/components)',
  table: 'DataTable (ds/components)',
  textarea: 'TextInput (ds/atoms)',
}

describe('screens, components and app files use ds/ parts only', () => {
  it('has files to check', () => {
    expect(files.length).toBeGreaterThan(5)
    expect(files.map(rel)).toContain('App.tsx')
  })

  it('has no raw <button>, <input>, <select>, <table> or <textarea>', () => {
    const hits = files.flatMap((f) =>
      Object.entries(RAW)
        .filter(([tag]) => new RegExp(`<${tag}[\\s>/]`).test(code(f)))
        .map(([tag, part]) => `${rel(f)}: raw <${tag}>; use ${part}`),
    )
    expect(hits).toEqual([])
  })

  it('has no style={{ }} setting colour, border, font, spacing or size', () => {
    const hits = files.flatMap((f) =>
      styleObjects(code(f))
        .filter(badStyle)
        .map(
          () =>
            `${rel(f)}: inline style; use a ds/ part (Stack, Banner, ...) or a class in the screen's token-only CSS`,
        ),
    )
    expect(hits).toEqual([])
  })

  it('imports CSS only from ds/ or the screen own file', () => {
    const hits = files.flatMap((f) =>
      [...code(f).matchAll(/import\s+(?:[^'"]*from\s+)?['"]([^'"]+\.css)['"]/g)]
        .map((m) => m[1])
        .filter((spec) => {
          const target = join(f, '..', spec)
          // allowed: anything under ds/, or a sibling .css file next to a screen
          return !(rel(target).startsWith('ds/') || (f.includes('/screens/') && join(target, '..') === join(f, '..')))
        })
        .map((spec) => `${rel(f)}: imports ${spec}; use ds/ parts or a token-only CSS file beside the screen`),
    )
    expect(hits).toEqual([])
  })
})

describe('guard matchers', () => {
  it('flags colour, template-literal width, shorthand and spread styles', () => {
    const bad = [
      '<i style={{ color: "red" }} />',
      '<i style={{ width: `${p}%` }} />',
      '<i style={{ ...base, color }} />',
      '<i style={{ marginTop: 4, height: h }} />',
    ]
    for (const src of bad) expect(styleObjects(src).some(badStyle), src).toBe(true)
  })

  it('allows CSS custom properties only', () => {
    const ok = ["<i style={{ ['--x' as string]: v }} />", "<i style={{ '--pct': `${p}%` }} />", '<i style={{ opacity: 0.5 }} />']
    for (const src of ok) expect(styleObjects(src).some(badStyle), src).toBe(false)
    expect(styleObjects("<i style={{ '--x': 1, color: 'red' }} />").some(badStyle)).toBe(true)
  })

  it('stripComments drops comments but keeps // inside strings', () => {
    const src = "const u = 'http://x.test' // <button>\n/* <input> */ const v = \"a//b\""
    const out = stripComments(src)
    expect(out).toContain("'http://x.test'")
    expect(out).toContain('"a//b"')
    expect(out).not.toContain('<button>')
    expect(out).not.toContain('<input>')
  })
})
