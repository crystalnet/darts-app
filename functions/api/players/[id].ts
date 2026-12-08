import { json, type Env } from '../../lib/env'
import type { Player } from '../../../src/domain/types'

export const onRequestPatch: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const id = String(params.id)
  const b = (await request.json().catch(() => null)) as Partial<Player> | null
  if (!b || (b.isMe !== undefined && typeof b.isMe !== 'boolean') || (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim()))) {
    return json({ error: 'invalid patch' }, 400)
  }
  const exists = await env.DB.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first()
  if (!exists) return json({ error: 'not found' }, 404)

  const stmts: D1PreparedStatement[] = []
  // Only one player may be "me": setting it clears it on everyone else.
  if (b.isMe === true) stmts.push(env.DB.prepare('UPDATE players SET is_me = 0 WHERE id != ?').bind(id))
  if (typeof b.name === 'string') {
    stmts.push(env.DB.prepare('UPDATE players SET name = ? WHERE id = ?').bind(b.name.trim(), id))
  }
  if (typeof b.isMe === 'boolean') {
    stmts.push(env.DB.prepare('UPDATE players SET is_me = ? WHERE id = ?').bind(b.isMe ? 1 : 0, id))
  }
  if (stmts.length) await env.DB.batch(stmts)

  const r = await env.DB.prepare('SELECT id, name, is_me AS isMe FROM players WHERE id = ?')
    .bind(id)
    .first<{ id: string; name: string; isMe: number }>()
  return json({ id: r!.id, name: r!.name, isMe: r!.isMe === 1 } satisfies Player)
}
