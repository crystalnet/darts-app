import { verifySession } from '../lib/session'
import type { Env } from '../lib/env'

function getCookie(header: string | null, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return null
}

export const onRequest: PagesFunction<Env> = async ({ request, env, next }) => {
  if (!env.SESSION_SECRET) return new Response('server misconfigured', { status: 500 }) // fail closed
  if (new URL(request.url).pathname === '/api/login') return next()
  const token = getCookie(request.headers.get('cookie'), 'session')
  if (!token || !(await verifySession(env.SESSION_SECRET, token, Date.now()))) {
    return new Response(null, { status: 401 })
  }
  return next()
}
