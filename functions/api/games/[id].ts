import { json, type Env } from '../../lib/env'
import { parseGamePayload } from '../../lib/validate'

export const onRequestPut: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const g = parseGamePayload(await request.json().catch(() => null))
  if (!g) return json({ error: 'invalid payload' }, 400)
  if (g.id !== params.id) return json({ error: 'id mismatch' }, 400)

  const ids = [...new Set([...g.playerIds, ...(g.winnerPlayerId ? [g.winnerPlayerId] : [])])]
  const { results } = await env.DB.prepare(
    `SELECT id FROM players WHERE id IN (${ids.map(() => '?').join(',')})`,
  )
    .bind(...ids)
    .all<{ id: string }>()
  if (results.length !== ids.length) return json({ error: 'unknown player' }, 400)

  const db = env.DB
  // One batch = one transaction: delete-then-insert makes the PUT idempotent. Deleting the game
  // cascades to game_players and darts.
  await db.batch([
    db.prepare('DELETE FROM games WHERE id = ?').bind(g.id),
    db
      .prepare(
        `INSERT INTO games (id, type, status, settings_json, started_at, finished_at, winner_player_id, tied_player_ids)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        g.id, g.type, g.status, JSON.stringify(g.settings), g.startedAt, g.finishedAt, g.winnerPlayerId,
        g.tiedPlayerIds ? JSON.stringify(g.tiedPlayerIds) : null,
      ),
    ...g.playerIds.map((pid, ord) =>
      db.prepare('INSERT INTO game_players (game_id, player_id, ord) VALUES (?, ?, ?)').bind(g.id, pid, ord),
    ),
    ...g.darts.map((d) =>
      db
        .prepare(
          `INSERT INTO darts (game_id, leg, player_id, turn, dart_no, segment, multiplier, score, is_bust, remaining_before)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(g.id, d.leg, d.playerId, d.turn, d.dartNo, d.segment, d.multiplier, d.score, d.isBust ? 1 : 0, d.remainingBefore),
    ),
  ])
  return json({ id: g.id })
}

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ env, params }) => {
  await env.DB.prepare('DELETE FROM games WHERE id = ?').bind(String(params.id)).run()
  return new Response(null, { status: 204 })
}
