import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// ds CSS and screen CSS are all global; a shared class name would merge both rule sets.
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.css') ? [p] : []
  })

// Class names used in selectors (comments and declaration bodies stripped).
const classesOf = (file: string): Set<string> => {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const selectors = css.replace(/{[^}]*}/g, '{}')
  return new Set([...selectors.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))
}

it('no class selector in ds CSS is also defined in non-ds CSS under src/ui (screens)', () => {
  const all = walk('src/ui')
  const ds = all.filter((f) => f.startsWith('src/ui/ds/'))
  const legacy = all.filter((f) => !f.startsWith('src/ui/ds/'))
  // guard against passing vacuously if the screen stylesheets move
  expect(legacy.length).toBeGreaterThan(0)
  const legacyClasses = new Set(legacy.flatMap((f) => [...classesOf(f)]))
  const clashes = ds.flatMap((f) => [...classesOf(f)].filter((c) => legacyClasses.has(c)).map((c) => `.${c} is a ds class (${f}) but a screen stylesheet also defines it; rename the screen class`))
  expect(clashes).toEqual([])
})
