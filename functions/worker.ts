// Workers entry: routes /api/* to the existing Pages-style handlers (same signatures,
// same middleware). Static files are served from dist by the [assets] binding before
// this runs (see wrangler.toml run_worker_first).
import type { Env } from './lib/env'
import { onRequest as middleware } from './api/_middleware'
import * as login from './api/login'
import * as players from './api/players/index'
import * as player from './api/players/[id]'
import * as games from './api/games/index'
import * as game from './api/games/[id]'
import * as stats from './api/stats/[playerId]'

type Handler = PagesFunction<Env, string>
type Module = Partial<Record<'onRequestGet' | 'onRequestPost' | 'onRequestPut' | 'onRequestPatch' | 'onRequestDelete', Handler>>

// Order matters only where patterns overlap (none do today).
const routes: [RegExp, string[], Module][] = [
  [/^\/api\/login$/, [], login],
  [/^\/api\/players$/, [], players],
  [/^\/api\/players\/([^/]+)$/, ['id'], player],
  [/^\/api\/games$/, [], games],
  [/^\/api\/games\/([^/]+)$/, ['id'], game],
  [/^\/api\/stats\/([^/]+)$/, ['playerId'], stats],
]

const methodKey = (m: string) =>
  `onRequest${m.charAt(0)}${m.slice(1).toLowerCase()}` as keyof Module

function route(request: Request): { handler: Handler | null; params: Record<string, string> } | null {
  const path = new URL(request.url).pathname
  for (const [re, names, mod] of routes) {
    const m = re.exec(path)
    if (!m) continue
    const params = Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]))
    return { handler: mod[methodKey(request.method)] ?? null, params }
  }
  return null
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const match = route(request)
    // Minimal Pages EventContext: handlers only read request/env/params/next.
    const context = (next: () => Promise<Response>, params: Record<string, string> = {}) =>
      ({
        request,
        env,
        params,
        next,
        data: {},
        functionPath: new URL(request.url).pathname,
        waitUntil: (p: Promise<unknown>) => ctx?.waitUntil(p),
        passThroughOnException: () => ctx?.passThroughOnException(),
      }) as unknown as EventContext<Env, string, Record<string, unknown>>

    const inner = async (): Promise<Response> => {
      if (!match) return new Response(null, { status: 404 })
      if (!match.handler) return new Response(null, { status: 405 })
      return match.handler(context(inner, match.params))
    }
    return middleware(context(inner))
  },
}
