/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// CSS is read from disk: vitest returns empty text for CSS imports.
const css = readFileSync(join(__dirname, '../../../src/ui/ds/molecules/molecules.css'), 'utf8')

it('the large TopBar title is heading size, scoped to the large bar only', () => {
  expect(css).toMatch(/\.ds-topbar--large \.ds-topbar__title\s*\{[^}]*font-size:\s*var\(--fs-heading\)/)
  expect(css).not.toMatch(/(^|\n)\.ds-topbar__title\s*\{[^}]*--fs-heading/)
})

it('the two-line title block has its own rule: fills the bar (flex 1, min-width 0), so Quit stays at the right edge', () => {
  expect(css).toMatch(/(^|\n)\.ds-topbar__titles\s*\{[^}]*flex:\s*1;[^}]*min-width:\s*0/)
  expect(css).not.toMatch(/\.ds-topbar--large\s*\/\*/)
})
