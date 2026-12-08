import type { DartRow, GamePayload } from '../../src/domain/types'

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x)

function parseDart(x: unknown, playerIds: string[]): DartRow | null {
  if (!isObj(x)) return null
  const { leg, playerId, turn, dartNo, segment, multiplier, score, isBust, remainingBefore } = x
  if (!isInt(leg) || !isInt(turn) || !isInt(dartNo) || !isInt(segment) || !isInt(multiplier) || !isInt(score)) {
    return null
  }
  if (!isStr(playerId) || !playerIds.includes(playerId)) return null
  if (!((segment >= 0 && segment <= 20) || segment === 25)) return null
  if (multiplier < 0 || multiplier > 3) return null
  if (typeof isBust !== 'boolean') return null
  if (remainingBefore !== null && !isInt(remainingBefore)) return null
  return { leg, playerId, turn, dartNo, segment, multiplier, score, isBust, remainingBefore }
}

/** Returns a sanitized payload, or null if anything is malformed. */
export function parseGamePayload(x: unknown): GamePayload | null {
  if (!isObj(x)) return null
  const { id, type, status, settings, playerIds, startedAt, finishedAt, winnerPlayerId, darts } = x
  if (!isStr(id) || !isStr(startedAt) || !isStr(finishedAt)) return null
  if (type !== 'x01' && type !== 'atc') return null
  if (status !== 'finished' && status !== 'abandoned') return null
  if (!isObj(settings)) return null
  if (!Array.isArray(playerIds) || playerIds.length < 1 || playerIds.length > 6) return null
  if (!playerIds.every(isStr)) return null
  if (winnerPlayerId !== null && !isStr(winnerPlayerId)) return null
  if (!Array.isArray(darts)) return null
  const rows: DartRow[] = []
  for (const d of darts) {
    const row = parseDart(d, playerIds)
    if (!row) return null
    rows.push(row)
  }
  return {
    id,
    type,
    status,
    settings: settings as unknown as GamePayload['settings'],
    playerIds,
    startedAt,
    finishedAt,
    winnerPlayerId,
    darts: rows,
  }
}
