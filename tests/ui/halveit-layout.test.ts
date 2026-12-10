/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// CSS is read from disk: vitest returns empty text for CSS imports.
const css = readFileSync(join(__dirname, '../../src/ui/screens/halveItGame.css'), 'utf8')

it('the Halve-It board takes the free space and hides its svg under 120px', () => {
  expect(css).toMatch(/\.halveit-game__board\s*\{[^}]*flex:\s*1 1 0[^}]*container:\s*hboard\s*\/\s*size/)
  expect(css).toMatch(/@container hboard \(max-height:\s*119px\)\s*\{[^}]*\.halveit-game__board > svg\s*\{[^}]*display:\s*none/)
})

it('when the board goes away the main block centres, and the label steps down on narrow screens', () => {
  expect(css).toMatch(/@container halveitgame \(max-height:\s*\d+px\)\s*\{[^}]*\.halveit-game\s*\{[^}]*justify-content:\s*center[^}]*\}[^}]*\.halveit-game__board\s*\{[^}]*display:\s*none/)
  expect(css).toMatch(/@container halveitgame \(max-width:\s*\d+px\)\s*\{[^}]*\.big-number\s*\{[^}]*font-size/)
})

it('the current player block is one centred column, not a row', () => {
  expect(css).not.toMatch(/flex-direction:\s*row/)
})
