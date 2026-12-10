/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Capitalised words longer than 3 letters that are allowed (abbreviations, status banners). */
const ALLOWED_CAPS = new Set(['BUST'])

/** Problem with a visible string, or null when it is sentence case. */
export function sentenceCaseProblem(s: string): string | null {
  const t = s.trim()
  if (!t) return null
  // first character: upper-case letter, digit or symbol (anything that is not a lower-case letter)
  if (/^\p{Ll}/u.test(t)) return 'starts with a lower-case letter'
  const shout = t.match(/\b[A-Z]{4,}\b/g)?.find((w) => !ALLOWED_CAPS.has(w))
  if (shout) return `all-caps word "${shout}"`
  return null
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []
  })

/** Visible strings in JSX: literal text children and label/title/aria-label/placeholder/body values. */
export function visibleStrings(src: string): string[] {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const out: string[] = []
  for (const m of code.matchAll(/\b(?:label|title|aria-label|placeholder|confirmLabel|body)=(?:"([^"]*)"|\{'([^']*)'\})/g))
    out.push(m[1] ?? m[2])
  // plain text between an opening JSX tag and the next <; the tag must not follow an identifier (that is a generic, `Promise<void>`)
  for (const m of code.matchAll(/(?:(?<![\w$])<[A-Za-z][\w.]*(?:\s[^<>]*)?>|<\/[\w.]+>)([^<>{}]+)</g)) {
    const t = m[1].trim()
    if (/^[\p{L}\p{N}]/u.test(t) && !/[=;]/.test(t)) out.push(t)
  }
  return out
}

describe('sentence-case matcher', () => {
  it('accepts sentence case, proper names, digits and symbols', () => {
    for (const ok of ['Abandoned', 'Start game', 'X01', 'T20 · D19', '301 · Leg 1', '–', 'Avg 26.0', 'BUST']) expect(sentenceCaseProblem(ok)).toBeNull()
  })
  it('rejects a lower-case start and shouting', () => {
    expect(sentenceCaseProblem('abandoned')).toMatch(/lower-case/)
    expect(sentenceCaseProblem('next')).toMatch(/lower-case/)
    expect(sentenceCaseProblem('Start GAME')).toMatch(/all-caps/)
  })
  it('extracts attribute and text literals', () => {
    expect(visibleStrings('<Button label="go">Hello</Button>')).toEqual(['go', 'Hello'])
    expect(visibleStrings('<Sheet title="Quit?" />')).toEqual(['Quit?'])
  })
})

describe('UI text is sentence case', () => {
  it('every visible literal in src/ui/**/*.tsx', () => {
    const bad: string[] = []
    for (const f of walk('src/ui')) {
      for (const s of visibleStrings(readFileSync(f, 'utf8'))) {
        const p = sentenceCaseProblem(s)
        if (p) bad.push(`${f}: "${s}" ${p}`)
      }
    }
    expect(bad).toEqual([])
  })
})
