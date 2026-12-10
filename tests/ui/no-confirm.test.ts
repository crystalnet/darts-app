import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : []
  })

// Code without comments, so a mention in a doc comment is not a call.
const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
const usesConfirm = (f: string) => /window\.confirm/.test(code(f))

// Screens still on the old look. The task that migrates one must delete its entry here.
const PENDING = [
  'src/ui/screens/X01Game.tsx',
  'src/ui/screens/AtcGame.tsx',
  'src/ui/screens/X01Setup.tsx',
  'src/ui/screens/AtcSetup.tsx',
]

it('no window.confirm anywhere under src/ (destructive actions use ConfirmSheet)', () => {
  const hits = walk('src').filter((f) => !PENDING.includes(f) && usesConfirm(f))
  expect(hits).toEqual([])
})

it('every PENDING entry still uses window.confirm (remove the entry once migrated)', () => {
  expect(PENDING.filter((f) => !usesConfirm(f))).toEqual([])
})
