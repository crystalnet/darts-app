// @vitest-environment node
import { describe, it, expect } from 'vitest'
import worker from '../../functions/worker'

const env = { APP_PASSWORD: 'pw', SESSION_SECRET: 'secret', DB: {} }
const fetchW = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://x${path}`, init), env as never)

async function sessionCookie(): Promise<string> {
  const r = await fetchW('/api/login', {
    method: 'POST',
    body: JSON.stringify({ password: 'pw' }),
    headers: { 'content-type': 'application/json' },
  })
  expect(r.status).toBe(204)
  return r.headers.get('set-cookie')!.split(';')[0]
}

describe('worker router', () => {
  it('login is reachable without a session', async () => {
    expect((await sessionCookie()).startsWith('session=')).toBe(true)
  })

  it('guards other routes with the middleware', async () => {
    expect((await fetchW('/api/players')).status).toBe(401)
  })

  it('404 for unknown api paths, 405 for a known path with the wrong method', async () => {
    const cookie = await sessionCookie()
    expect((await fetchW('/api/nope', { headers: { cookie } })).status).toBe(404)
    expect((await fetchW('/api/players/abc', { method: 'GET', headers: { cookie } })).status).toBe(405)
  })

  it('passes path params to the handler', async () => {
    const cookie = await sessionCookie()
    let bound: unknown[] = []
    // fake D1: the player lookup finds nothing, so the handler answers 404 after binding the id
    const DB = { prepare: () => ({ bind: (...a: unknown[]) => ((bound = a), { first: async () => null }) }) }
    const r = await worker.fetch(
      new Request('https://x/api/players/abc', { method: 'PATCH', headers: { cookie }, body: '{"isMe":true}' }),
      { ...env, DB } as never,
    )
    expect(r.status).toBe(404)
    expect(bound).toEqual(['abc'])
  })
})
