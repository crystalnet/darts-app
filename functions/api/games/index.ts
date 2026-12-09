import { json, type Env } from '../../lib/env'
import type { GameSummary } from '../../../src/domain/types'
import { atcTiedPlayers, type AtcPlayerTotals } from '../../lib/atcTie'

interface Row {
  id: string
  type: GameSummary['type']
  status: GameSummary['status']
  startedAt: string
  winnerPlayerId: string | null
  playerIds: string | null
  tiedJson: string | null
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const raw = Number(new URL(request.url).searchParams.get('limit') ?? 50)
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, 500) : 50
  // Subquery keeps players in seating order (ord) inside group_concat.
  const { results } = await env.DB.prepare(
    `SELECT g.id, g.type, g.status, g.started_at AS startedAt, g.winner_player_id AS winnerPlayerId,
            g.tied_player_ids AS tiedJson,
            (SELECT group_concat(player_id, ',') FROM
               (SELECT player_id FROM game_players WHERE game_id = g.id ORDER BY ord)) AS playerIds
     FROM games g ORDER BY g.started_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all<Row>()
  const out: GameSummary[] = results.map(({ tiedJson, ...r }) => {
    const g: GameSummary = { ...r, playerIds: r.playerIds ? r.playerIds.split(',') : [] }
    if (tiedJson) {
      try {
        g.tiedPlayerIds = JSON.parse(tiedJson)
      } catch {
        // malformed stored ties: treat as not stored
      }
    }
    return g
  })
  await addAtcTies(env, out)
  return json(out)
}

// Fallback for old ATC rows stored before ties were persisted: a finished ATC game without a sole
// winner and without stored ties is a tie; derive the tied players from dart totals.
async function addAtcTies(env: Env, games: GameSummary[]): Promise<void> {
  const ties = games.filter((g) => g.type === 'atc' && g.status === 'finished' && !g.winnerPlayerId && !g.tiedPlayerIds)
  if (ties.length === 0) return
  // One placeholder per game: the list is capped at 500 rows, D1 allows 100 bound params per statement.
  const totals = new Map<string, AtcPlayerTotals[]>()
  const bull = new Map<string, boolean>()
  for (let i = 0; i < ties.length; i += 90) {
    const ids = ties.slice(i, i + 90).map((g) => g.id)
    const { results } = await env.DB.prepare(
      `SELECT d.game_id AS gameId, g.settings_json AS settings, d.player_id AS playerId,
              count(*) AS darts, sum(d.multiplier > 0) AS hits
       FROM darts d JOIN games g ON g.id = d.game_id
       WHERE d.game_id IN (${ids.map(() => '?').join(',')})
       GROUP BY d.game_id, d.player_id`,
    )
      .bind(...ids)
      .all<AtcPlayerTotals & { gameId: string; settings: string }>()
    for (const r of results) {
      if (!totals.has(r.gameId)) totals.set(r.gameId, [])
      totals.get(r.gameId)!.push({ playerId: r.playerId, darts: r.darts, hits: r.hits })
      bull.set(r.gameId, JSON.parse(r.settings)?.bullFinish === true)
    }
  }
  for (const g of ties) g.tiedPlayerIds = atcTiedPlayers(g.playerIds, totals.get(g.id) ?? [], bull.get(g.id) ?? false)
}
