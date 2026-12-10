/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// CSS is read from disk: vitest returns empty text for CSS imports.
const css = readFileSync(join(__dirname, '../../src/ui/screens/g121Game.css'), 'utf8')

it('the 121 aim board hides itself below 120px and the main block is centred', () => {
  expect(css).toMatch(/\.g121__aim\s*\{[^}]*container:\s*g121board\s*\/\s*size/)
  expect(css).toMatch(/@container g121board \(max-height:\s*119px\)\s*\{[^}]*\.g121__aim \.dartboard\s*\{[^}]*display:\s*none/)
  expect(css).toMatch(/\.g121\s*\{[^}]*justify-content:\s*center/)
})
