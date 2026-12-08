export interface Env {
  DB: D1Database
  APP_PASSWORD: string
  SESSION_SECRET: string
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
