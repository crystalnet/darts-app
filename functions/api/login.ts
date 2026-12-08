import { signSession } from '../lib/session'
import type { Env } from '../lib/env'

const YEAR_S = 31536000
const enc = new TextEncoder()

// Compare SHA-256 digests so comparison time does not depend on matching prefix length.
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all(
    [a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))),
  )
  let diff = 0
  for (let i = 0; i < da.length; i++) diff |= da[i] ^ db[i]
  return diff === 0
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Fail closed: a missing secret must never allow (or sign) a login.
  if (!env.APP_PASSWORD || !env.SESSION_SECRET) {
    return new Response('server misconfigured', { status: 500 })
  }
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null
  if (typeof body?.password !== 'string' || !body.password || !(await safeEqual(body.password, env.APP_PASSWORD))) {
    return new Response(null, { status: 401 })
  }
  const token = await signSession(env.SESSION_SECRET, Date.now() + YEAR_S * 1000)
  return new Response(null, {
    status: 204,
    headers: {
      'set-cookie': `session=${token}; HttpOnly; Secure; SameSite=Strict; Max-Age=${YEAR_S}; Path=/`,
    },
  })
}
