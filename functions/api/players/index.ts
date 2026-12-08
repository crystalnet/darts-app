import { json, type Env } from '../../lib/env'
import type { Player } from '../../../src/domain/types'

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    'SELECT id, name, is_me AS isMe FROM players ORDER BY rowid', // insertion order (created_at has only 1s resolution)
  ).all<{ id: string; name: string; isMe: number }>()
  const players: Player[] = results.map((r) => ({ id: r.id, name: r.name, isMe: r.isMe === 1 }))
  return json(players)
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = (await request.json().catch(() => null)) as Partial<Player> | null
  if (!b || typeof b.id !== 'string' || !b.id || typeof b.name !== 'string' || !b.name.trim()) {
    return json({ error: 'invalid player' }, 400)
  }
  if (b.isMe !== undefined && typeof b.isMe !== 'boolean') return json({ error: 'invalid isMe' }, 400)
  const isMe = b.isMe === true
  const name = b.name.trim()
  const stmts = [
    // Only one player may be "me": setting it clears it on everyone else.
    ...(isMe ? [env.DB.prepare('UPDATE players SET is_me = 0')] : []),
    env.DB.prepare('INSERT INTO players (id, name, is_me) VALUES (?, ?, ?)').bind(b.id, name, isMe ? 1 : 0),
  ]
  try {
    await env.DB.batch(stmts)
  } catch (e) {
    // Only a duplicate id is a client error; anything else is a genuine 500.
    if (/UNIQUE|PRIMARY KEY/i.test(String(e instanceof Error ? `${e.message} ${e.cause ?? ''}` : e))) {
      return json({ error: 'player exists' }, 409)
    }
    return json({ error: 'internal error' }, 500)
  }
  return json({ id: b.id, name, isMe } satisfies Player, 201)
}
