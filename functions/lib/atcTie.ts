export interface AtcPlayerTotals {
  playerId: string
  darts: number
  hits: number
}

/**
 * Tied winners of a finished Around the Clock game: players who hit every target
 * (20, or 21 with bull finish) with the fewest darts. Returned in seating order.
 */
export function atcTiedPlayers(playerIds: string[], rows: AtcPlayerTotals[], bullFinish: boolean): string[] {
  const targets = bullFinish ? 21 : 20
  const done = rows.filter((r) => r.hits >= targets)
  if (done.length === 0) return []
  const best = Math.min(...done.map((r) => r.darts))
  const tied = new Set(done.filter((r) => r.darts === best).map((r) => r.playerId))
  return playerIds.filter((id) => tied.has(id))
}
