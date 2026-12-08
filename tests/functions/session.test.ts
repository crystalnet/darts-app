// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { signSession, verifySession } from '../../functions/lib/session'

const NOW = 1_000_000

describe('session', () => {
  it('verifies a freshly signed token', async () => {
    const t = await signSession('secret', NOW + 1000)
    expect(await verifySession('secret', t, NOW)).toBe(true)
  })
  it('rejects a tampered token', async () => {
    const t = await signSession('secret', NOW + 1000)
    const [exp, sig] = t.split('.')
    expect(await verifySession('secret', `${Number(exp) + 5000}.${sig}`, NOW)).toBe(false)
    expect(await verifySession('secret', `${exp}.${sig.slice(0, -2)}AA`, NOW)).toBe(false)
    expect(await verifySession('secret', 'garbage', NOW)).toBe(false)
  })
  it('rejects an expired token', async () => {
    const t = await signSession('secret', NOW - 1)
    expect(await verifySession('secret', t, NOW)).toBe(false)
  })
  it('rejects a wrong secret', async () => {
    const t = await signSession('secret', NOW + 1000)
    expect(await verifySession('other', t, NOW)).toBe(false)
  })
})
