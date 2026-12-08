import { json, type Env } from '../../lib/env'
import { isNameConflict, nameTaken } from '../../lib/playerNames'
import type { Player } from '../../../src/domain/types'

export const onRequestPatch: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const id = String(params.id)
  const b = (await request.json().catch(() => null)) as Partial<Player> | null
  if (!b || (b.isMe !== undefined && typeof b.isMe !== 'boolean') || (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim()))) {
    return json({ error: 'invalid patch' }, 400)
  }
  const exists = await env.DB.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first()
  if (!exists) return json({ error: 'not found' }, 404)
  const name = typeof b.name === 'string' ? b.name.trim() : undefined
  if (name !== undefined && (await nameTaken(env.DB, name, id))) return json({ error: 'name taken' }, 409)

  const stmts: D1PreparedStatement[] = []
  // Only one player may be "me": setting it clears it on everyone else.
  if (b.isMe === true) stmts.push(env.DB.prepare('UPDATE players SET is_me = 0 WHERE id != ?').bind(id))
  if (name !== undefined) stmts.push(env.DB.prepare('UPDATE players SET name = ? WHERE id = ?').bind(name, id))
  if (typeof b.isMe === 'boolean') {
    stmts.push(env.DB.prepare('UPDATE players SET is_me = ? WHERE id = ?').bind(b.isMe ? 1 : 0, id))
  }
  try {
    if (stmts.length) await env.DB.batch(stmts)
  } catch (e) {
    // a concurrent write of the same name slipped past the pre-check
    if (isNameConflict(e)) return json({ error: 'name taken' }, 409)
    return json({ error: 'internal error' }, 500)
  }

  const r = await env.DB.prepare('SELECT id, name, is_me AS isMe FROM players WHERE id = ?')
    .bind(id)
    .first<{ id: string; name: string; isMe: number }>()
  return json({ id: r!.id, name: r!.name, isMe: r!.isMe === 1 } satisfies Player)
}
