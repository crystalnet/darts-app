import { json, type Env } from '../../lib/env'
import { playerStats } from '../../../src/domain/stats'
import type { DartRow, GameDarts } from '../../../src/domain/types'

interface Row {
  gameId: string
  type: GameDarts['type']
  status: GameDarts['status']
  startedAt: string
  winnerPlayerId: string | null
  settingsJson: string
  leg: number
  turn: number
  dartNo: number
  segment: number
  multiplier: number
  score: number
  isBust: number
  remainingBefore: number | null
}

export const onRequestGet: PagesFunction<Env, 'playerId'> = async ({ env, params }) => {
  const playerId = String(params.playerId)
  const player = await env.DB.prepare('SELECT id FROM players WHERE id = ?').bind(playerId).first()
  if (!player) return json({ error: 'unknown player' }, 404)

  // One query: this player's darts joined with their game. Games without darts for the player are irrelevant.
  const { results } = await env.DB.prepare(
    `SELECT g.id AS gameId, g.type, g.status, g.started_at AS startedAt, g.winner_player_id AS winnerPlayerId,
            g.settings_json AS settingsJson, d.leg, d.turn, d.dart_no AS dartNo, d.segment, d.multiplier,
            d.score, d.is_bust AS isBust, d.remaining_before AS remainingBefore
     FROM darts d JOIN games g ON g.id = d.game_id
     WHERE d.player_id = ?
     ORDER BY g.started_at, d.id`,
  )
    .bind(playerId)
    .all<Row>()

  const games = new Map<string, GameDarts>()
  for (const r of results) {
    let g = games.get(r.gameId)
    if (!g) {
      let settings: Record<string, unknown> = {}
      try {
        const parsed = JSON.parse(r.settingsJson)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) settings = parsed
      } catch {
        // malformed settings: fall back to defaults
      }
      g = {
        gameId: r.gameId,
        type: r.type,
        status: r.status,
        startedAt: r.startedAt,
        winnerPlayerId: r.winnerPlayerId,
        doubleOut: r.type === 'x01' && settings.doubleOut === true,
        bullFinish: r.type === 'atc' && settings.bullFinish === true,
        settings,
        darts: [],
      }
      games.set(r.gameId, g)
    }
    const d: DartRow = {
      leg: r.leg,
      playerId,
      turn: r.turn,
      dartNo: r.dartNo,
      segment: r.segment,
      multiplier: r.multiplier,
      score: r.score,
      isBust: r.isBust === 1,
      remainingBefore: r.remainingBefore,
    }
    g.darts.push(d)
  }
  return json(playerStats([...games.values()]))
}
