// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { onRequestPost as login } from '../../functions/api/login'
import { onRequest as middleware } from '../../functions/api/_middleware'

// Minimal fake of the Pages context; handlers only read request/env/next.
const call = (fn: unknown, url: string, env: object, init?: RequestInit) =>
  (fn as (c: unknown) => Promise<Response>)({
    request: new Request(url, init),
    env,
    next: async () => new Response('next', { status: 200 }),
  })
const post = (password: unknown) => ({
  method: 'POST',
  body: JSON.stringify({ password }),
  headers: { 'content-type': 'application/json' },
})

describe('login', () => {
  it('500 when APP_PASSWORD or SESSION_SECRET is missing, even for empty password', async () => {
    for (const env of [{ SESSION_SECRET: 's' }, { APP_PASSWORD: 'x' }, {}]) {
      expect((await call(login, 'http://x/api/login', env, post(''))).status).toBe(500)
    }
  })
  it('401 for empty, non-string and wrong passwords', async () => {
    const env = { APP_PASSWORD: 'pw', SESSION_SECRET: 's' }
    for (const p of ['', 5, null, 'wrong']) {
      expect((await call(login, 'http://x/api/login', env, post(p))).status).toBe(401)
    }
  })
  it('204 with cookie for the right password', async () => {
    const res = await call(login, 'http://x/api/login', { APP_PASSWORD: 'pw', SESSION_SECRET: 's' }, post('pw'))
    expect(res.status).toBe(204)
    expect(res.headers.get('set-cookie')).toContain('HttpOnly; Secure')
  })
})

describe('middleware', () => {
  it('fails closed (500) when SESSION_SECRET is missing', async () => {
    expect((await call(middleware, 'http://x/api/players', {})).status).toBe(500)
    expect((await call(middleware, 'http://x/api/login', {})).status).toBe(500)
  })
  it('401 without cookie, passes /api/login through', async () => {
    const env = { SESSION_SECRET: 's' }
    expect((await call(middleware, 'http://x/api/players', env)).status).toBe(401)
    expect((await call(middleware, 'http://x/api/login', env)).status).toBe(200)
  })
})
