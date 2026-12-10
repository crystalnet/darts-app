/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Screens and shared components must compose ds/ parts; no raw controls, inline styling or foreign CSS.
const UI = join(__dirname, '../../../src/ui')
const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p, ext) : ext.test(p) ? [p] : []
  })
const rel = (p: string) => relative(UI, p).replaceAll('\\', '/')
// Source without comments, so a mention in a doc comment is not a violation.
const code = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const files = [...walk(join(UI, 'screens'), /\.tsx$/), ...walk(join(UI, 'components'), /\.tsx$/)]

const RAW: Record<string, string> = {
  button: 'Button or IconButton (ds/atoms)',
  input: 'TextInput, Switch or Field (ds/atoms, ds/molecules)',
  select: 'Segmented or a ds sheet list (ds/molecules, ds/components)',
  table: 'DataTable (ds/components)',
  textarea: 'TextInput (ds/atoms)',
}
// Inline style props that set look or size; layout must come from ds parts or token-only CSS.
const STYLE_PROPS =
  /\b(color|background(Color)?|border\w*|fontSize|font|margin\w*|padding\w*|width|height|minWidth|maxWidth|minHeight|maxHeight)\s*:/

describe('screens and components use ds/ parts only', () => {
  it('has files to check', () => {
    expect(files.length).toBeGreaterThan(5)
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
      [...code(f).matchAll(/style=\{\{([^}]*)\}\}/g)]
        .filter((m) => STYLE_PROPS.test(m[1]))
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
