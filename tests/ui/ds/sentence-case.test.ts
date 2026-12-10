/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Capitalised words longer than 3 letters that are allowed (abbreviations, status banners). */
const ALLOWED_CAPS = new Set(['BUST'])

type Found = { s: string; /** false: text continues something before it (`{name} wins`), so only the shouting check applies */ start: boolean }

/** Problem with a visible string, or null when it is sentence case. */
export function sentenceCaseProblem(s: string, start = true): string | null {
  const t = s.trim()
  if (!t) return null
  // first character: upper-case letter, digit or symbol (anything that is not a lower-case letter)
  if (start && /^\p{Ll}/u.test(t)) return 'starts with a lower-case letter'
  const shout = t.match(/\b[A-Z]{4,}\b/g)?.find((w) => !ALLOWED_CAPS.has(w))
  if (shout) return `all-caps word "${shout}"`
  return null
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []
  })

/** Props whose string values are never shown (styling, behaviour, identity). Everything else on a component is visible text. */
const SILENT = new Set([
  'className', 'type', 'variant', 'tone', 'size', 'icon', 'kind', 'key', 'role', 'id', 'name', 'align', 'href', 'rel', 'target',
  'inputMode', 'autoComplete', 'value', 'htmlFor', 'src', 'ref', 'width', 'height', 'viewBox', 'fill', 'ring', 'mode', 'to',
  'tabIndex', 'autoFocus', 'active', 'form', 'game', 'gameKey', 'disabled', 'block', 'checked', 'open', 'size', 'aria-current', 'aria-modal', 'aria-hidden', 'aria-pressed', 'aria-live', 'aria-describedby', 'aria-labelledby',
])
/** Props shown on any element, also plain tags like <input placeholder="">. */
const VISIBLE = ['label', 'title', 'aria-label', 'placeholder', 'confirmLabel', 'body', 'empty', 'listTitle', 'caption', 'headline', 'subtitle', 'text']
/** Object-literal keys that hold visible text (`{ key: 'name', label: 'Player' }`). */
const OBJ_KEYS = ['label', 'title', 'header', 'headline', 'caption', 'empty', 'subtitle', 'text', 'placeholder']

/** The source of the balanced `{ … }` starting at `open` (index of the `{`), without the braces. */
function balanced(code: string, open: number): string {
  let depth = 0
  for (let i = open; i < code.length; i++) {
    if (code[i] === '{') depth++
    else if (code[i] === '}' && --depth === 0) return code.slice(open + 1, i)
  }
  return code.slice(open + 1)
}

/** String literals in a JS expression that are shown: whole value, ternary branches, `&&`, `||`, `??` operands. */
function exprStrings(expr: string): Found[] {
  const out: Found[] = []
  const e = expr.trim()
  const whole = /^(['"])([^'"\n]*)\1$/.exec(e)
  if (whole) out.push({ s: whole[2], start: true })
  // ternary branches (`? 'a' : 'b'`, also when the other branch is code), `&&`, `||`, `??` operands
  for (const m of e.matchAll(/(?:\?(?![.?:])|&&|\|\||\?\?)\s*(['"])([^'"\n]*)\1/g)) out.push({ s: m[2], start: true })
  for (const m of e.matchAll(/\?(?![.?:])[^:?]*:\s*(['"])([^'"\n]*)\1/g)) out.push({ s: m[2], start: true })
  // template literal: its static beginning
  const tpl = /^`([^`$]+)/.exec(e)
  if (tpl) out.push({ s: tpl[1], start: true })
  return out
}

/** True when the expression is plain data (no function bodies or object literals), so its literals are shown text. */
const simple = (e: string) => !/=>|[{}]/.test(e)

/** Visible strings in JSX and in the object literals that feed ds parts. */
export function visibleStrings(src: string): Found[] {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const out: Found[] = []

  // Children text starting at `j` (just after a tag end): literal text, `{expr}` children, text after them.
  const children = (j: number) => {
    let start = true
    while (j < code.length) {
      const next = code.slice(j).search(/[<{]/)
      const end = next < 0 ? code.length : j + next
      const t = code.slice(j, end).trim()
      // the text must look like words: no code punctuation
      if (/^[\p{L}\p{N}]/u.test(t) && !/[=;(){}]/.test(t)) out.push({ s: t, start })
      if (next < 0 || code[end] === '<') return
      const expr = balanced(code, end)
      if (simple(expr)) out.push(...exprStrings(expr))
      j = end + expr.length + 2
      start = false
    }
  }

  // Tags: a `<` right after a non-identifier is JSX (an identifier before it makes it a generic: `Promise<void>`).
  for (let i = 0; i < code.length; i++) {
    if (code[i] !== '<' || /[\w$]/.test(code[i - 1] ?? ' ')) continue
    if (code.startsWith('</', i) || code[i + 1] === '>') {
      children(code.indexOf('>', i) + 1)
      continue
    }
    const name = /^<([A-Za-z][\w.]*)/.exec(code.slice(i))
    if (!name) continue
    const isComponent = /^[A-Z]/.test(name[1])
    let j = i + name[0].length
    for (;;) {
      while (/\s/.test(code[j] ?? '')) j++
      if (j >= code.length) break
      if (code[j] === '/' || code[j] === '>') {
        j = code.indexOf('>', j) + 1
        if (code[j - 2] !== '/') children(j)
        break
      }
      if (code[j] === '{') {
        j += balanced(code, j).length + 2 // {...spread}
        continue
      }
      const attr = /^[\w:-]+/.exec(code.slice(j))
      if (!attr) break
      const prop = attr[0]
      j += prop.length
      if (code[j] !== '=') continue
      j++
      let values: Found[] = []
      if (code[j] === '"' || code[j] === "'") {
        const q = code[j]
        const close = code.indexOf(q, j + 1)
        values = [{ s: code.slice(j + 1, close), start: true }]
        j = close + 1
      } else if (code[j] === '{') {
        const expr = balanced(code, j)
        values = simple(expr) ? exprStrings(expr) : []
        j += expr.length + 2
      }
      const shown = VISIBLE.includes(prop) || (isComponent && !SILENT.has(prop) && !prop.startsWith('on') && !prop.startsWith('data-'))
      if (shown) out.push(...values)
    }
  }

  // Object literals: `label: 'Player'`
  for (const m of code.matchAll(new RegExp(`\\b(?:${OBJ_KEYS.join('|')}):\\s*(['"\`])([^'"\`$\\n]*)\\1`, 'g'))) out.push({ s: m[2], start: true })
  return out
}

const texts = (src: string) => visibleStrings(src).map((f) => f.s)
const bad = (src: string) => visibleStrings(src).filter((f) => sentenceCaseProblem(f.s, f.start)).map((f) => f.s)

describe('sentence-case matcher', () => {
  it('accepts sentence case, proper names, digits and symbols', () => {
    for (const ok of ['Abandoned', 'Start game', 'X01', 'T20 · D19', '301 · Leg 1', '–', 'Avg 26.0', 'BUST']) expect(sentenceCaseProblem(ok)).toBeNull()
  })
  it('rejects a lower-case start and shouting', () => {
    expect(sentenceCaseProblem('abandoned')).toMatch(/lower-case/)
    expect(sentenceCaseProblem('next')).toMatch(/lower-case/)
    expect(sentenceCaseProblem('Start GAME')).toMatch(/all-caps/)
  })
  it('text that continues something before it is only checked for shouting', () => {
    expect(sentenceCaseProblem('wins', false)).toBeNull()
    expect(sentenceCaseProblem('WINNER', false)).toMatch(/all-caps/)
  })
})

describe('sentence-case extraction (each pattern: found, and flagged when wrong)', () => {
  it('attribute literals on any element', () => {
    expect(texts('<Button label="go">Hello</Button>')).toEqual(['go', 'Hello'])
    expect(bad('<input placeholder="search" />')).toEqual(['search'])
    expect(bad('<input placeholder="Search" />')).toEqual([])
  })
  it('any quoted string prop on a ds component, but not silent ones', () => {
    expect(bad('<DataTable empty="nothing yet" />')).toEqual(['nothing yet'])
    expect(bad('<Sheet title="quit?" confirmLabel="Yes" />')).toEqual(['quit?'])
    expect(bad('<Banner caption="oops" />')).toEqual(['oops'])
    expect(bad('<Button variant="tonal" icon="undo" className="x" type="button">Undo</Button>')).toEqual([])
    expect(bad('<Fancy blurb="lower" />')).toEqual(['lower']) // unknown prop on a component counts as text
  })
  it('expression-valued props: ternary branches', () => {
    expect(bad("<Banner label={ok ? 'Fine' : 'broken'} />")).toEqual(['broken'])
    expect(bad("<Banner label={ok ? 'Fine' : 'Broken'} />")).toEqual([])
    expect(bad("<Banner tone={ok ? 'pass' : 'bust'} />")).toEqual([]) // silent prop
  })
  it('ternary and logical branches in JSX children', () => {
    expect(bad("<p>{done ? 'finished' : 'Running'}</p>")).toEqual(['finished'])
    expect(bad("<p>{done && 'ready'}</p>")).toEqual(['ready'])
    expect(bad("<p>{note || 'None'}</p>")).toEqual([])
  })
  it('object-literal label/title/header strings', () => {
    expect(bad("const cols = [{ key: 'name', label: 'player' }]")).toEqual(['player'])
    expect(bad("const cols = [{ key: 'name', label: 'Player' }]")).toEqual([])
    expect(bad("const o = { title: 'sheet title', header: 'Fine' }")).toEqual(['sheet title'])
  })
  it('JSX text after a {…} child', () => {
    expect(bad('<p>{n} legs</p>')).toEqual([]) // continuation, lower case is fine
    expect(bad('<p>{n} WINNERS</p>')).toEqual(['WINNERS'])
    expect(bad('<p>Pass to {name}</p>')).toEqual([])
    expect(bad('<p>pass to {name}</p>')).toEqual(['pass to'])
  })
  it('does not mistake generics, comparisons or code for text', () => {
    expect(bad("const [a, setA] = useState<void | Promise<void>>(); if (x === 'y') { go() }")).toEqual([])
  })
})

describe('UI text is sentence case', () => {
  it('every visible literal in src/ui/**/*.tsx', () => {
    const problems: string[] = []
    for (const f of walk('src/ui')) {
      for (const { s, start } of visibleStrings(readFileSync(f, 'utf8'))) {
        const p = sentenceCaseProblem(s, start)
        if (p) problems.push(`${f}: "${s}" ${p}`)
      }
    }
    expect(problems).toEqual([])
  })
})
