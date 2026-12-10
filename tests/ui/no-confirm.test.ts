import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : []
  })

// Screens still on the old look; each task that migrates one removes it here.
const PENDING = ['X01Game.tsx', 'AtcGame.tsx', 'X01Setup.tsx', 'AtcSetup.tsx']

it('no window.confirm anywhere under src/ (destructive actions use ConfirmSheet)', () => {
  const hits = walk('src').filter(
    (f) =>
      !PENDING.some((p) => f.endsWith(`screens/${p}`)) &&
      /window\.confirm/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')),
  )
  expect(hits).toEqual([])
})
