import { json, type Env } from '../../lib/env'
import type { GameSummary } from '../../../src/domain/types'

interface Row {
  id: string
  type: GameSummary['type']
  status: GameSummary['status']
  startedAt: string
  winnerPlayerId: string | null
  playerIds: string | null
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const raw = Number(new URL(request.url).searchParams.get('limit') ?? 50)
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, 500) : 50
  // Subquery keeps players in seating order (ord) inside group_concat.
  const { results } = await env.DB.prepare(
    `SELECT g.id, g.type, g.status, g.started_at AS startedAt, g.winner_player_id AS winnerPlayerId,
            (SELECT group_concat(player_id, ',') FROM
               (SELECT player_id FROM game_players WHERE game_id = g.id ORDER BY ord)) AS playerIds
     FROM games g ORDER BY g.started_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all<Row>()
  const out: GameSummary[] = results.map((r) => ({ ...r, playerIds: r.playerIds ? r.playerIds.split(',') : [] }))
  return json(out)
}
