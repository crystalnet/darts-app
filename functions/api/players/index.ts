import { json, type Env } from '../../lib/env'
import { isNameConflict, isUniqueViolation, nameTaken } from '../../lib/playerNames'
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
  const name = b.name.trim()
  if (await nameTaken(env.DB, name)) return json({ error: 'name taken' }, 409)

  const stmts = b.isMe
    ? [
        // Only one player may be "me": setting it clears it on everyone else.
        env.DB.prepare('UPDATE players SET is_me = 0'),
        env.DB.prepare('INSERT INTO players (id, name, is_me) VALUES (?, ?, 1)').bind(b.id, name),
      ]
    : [
        // Not requested: the player still becomes "me" when nobody is (decided atomically in SQL).
        env.DB.prepare(
          'INSERT INTO players (id, name, is_me) VALUES (?, ?, NOT EXISTS (SELECT 1 FROM players WHERE is_me = 1))',
        ).bind(b.id, name),
      ]
  try {
    await env.DB.batch(stmts)
  } catch (e) {
    // A racing insert of the same name or a duplicate id is a client error; anything else is a genuine 500.
    if (isNameConflict(e)) return json({ error: 'name taken' }, 409)
    if (isUniqueViolation(e)) return json({ error: 'player exists' }, 409)
    return json({ error: 'internal error' }, 500)
  }
  const r = await env.DB.prepare('SELECT is_me AS isMe FROM players WHERE id = ?').bind(b.id).first<{ isMe: number }>()
  return json({ id: b.id, name, isMe: r?.isMe === 1 } satisfies Player, 201)
}
