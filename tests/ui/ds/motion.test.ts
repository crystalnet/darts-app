/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MOTION } from '../../../src/ui/ds/motion'

describe('motion constants', () => {
  it('mirrors tokens.css', () => {
    // vitest returns empty text for CSS imports, so read the stylesheet from disk
    const css = readFileSync(join(__dirname, '../../../src/ui/ds/tokens.css'), 'utf8')
    const ms = (name: string) => Number(new RegExp(`${name}\\s*:\\s*(\\d+)ms`).exec(css)?.[1])
    expect({ turnHold: ms('--dur-turn-hold'), message: ms('--dur-message'), transition: ms('--dur-transition') }).toEqual(MOTION)
  })
})
