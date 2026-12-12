/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Read from disk: vitest returns empty text for CSS imports (even ?raw).
const ROOT = join(__dirname, '../../../src/ui')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const all = walk(ROOT)
const css = all.filter((p) => p.endsWith('.css')).map((p) => readFileSync(p, 'utf8')).join('\n')

// First class of each <button>'s className: a string literal or the head of a template literal.
// Buttons whose className is computed (Button, IconButton) cannot be parsed, so they are listed below.
const parsed = all
  .filter((p) => p.endsWith('.tsx'))
  .flatMap((p) => {
    const src = readFileSync(p, 'utf8')
    return [...src.matchAll(/<button\b/g)].flatMap((m) => {
      // Opening tag only: stop at the first '>' that is not an arrow ('=>').
      const tag = src.slice(m.index).match(/^[\s\S]*?[^=]>/)?.[0] ?? ''
      const cls = tag.match(/className=(?:"([\w-]+)|\{`([\w-]+))/)
      return cls ? [cls[1] ?? cls[2]] : []
    })
  })
const classes = [...new Set([...parsed, 'ds-btn', 'icon-btn'])]

describe('focus ring', () => {
  it('every class on a <button> has a :focus-visible rule', () => {
    expect(classes.length).toBeGreaterThan(10)
    const esc = (c: string) => c.replace(/[-]/g, '\\-')
    const missing = classes.filter((c) => !new RegExp(`\\.${esc(c)}:focus-visible`).test(css))
    expect(missing).toEqual([])
  })
})
