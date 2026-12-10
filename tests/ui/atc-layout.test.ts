/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// CSS is read from disk: vitest returns empty text for CSS imports.
const css = readFileSync(join(__dirname, '../../src/ui/screens/atcGame.css'), 'utf8')

it('the ATC board hides itself by a container query when it would be under 120px, the table stays', () => {
  expect(css).toMatch(/\.atc-game__board\s*\{[^}]*container:\s*board\s*\/\s*size/)
  expect(css).toMatch(/@container board \(max-height:\s*119px\)\s*\{[^}]*\.atc-game__board > svg\s*\{[^}]*display:\s*none/)
  expect(css).toMatch(/\.atc-game__table\s*\{[^}]*flex:\s*none/)
})
