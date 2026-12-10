import type { DartRow, GamePayload, GameType } from '../../src/domain/types'

const MAX_LEG_TURN = 1000
const MAX_DARTS = 5000
const GAME_TYPES: GameType[] = ['x01', 'atc', '121', 'shanghai', 'halveit']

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
  // {0,0} is the only miss with segment 0; the bull has no triple.
  if (segment === 0 && multiplier !== 0) return null
  if (segment === 25 && multiplier === 3) return null
  // upper bounds keep a hostile payload from making stats size huge arrays by max leg/turn
  if (leg < 1 || leg > MAX_LEG_TURN || turn < 1 || turn > MAX_LEG_TURN || dartNo < 1 || dartNo > 3) return null
  // score 0 is legal for double-in / ATC rows and busts; otherwise it is the face value.
  if (score !== 0 && score !== segment * multiplier) return null
  if (typeof isBust !== 'boolean') return null
  if (remainingBefore !== null && (!isInt(remainingBefore) || remainingBefore < 0)) return null
  return { leg, playerId, turn, dartNo, segment, multiplier, score, isBust, remainingBefore }
}

/** Returns a sanitized payload, or null if anything is malformed. */
export function parseGamePayload(x: unknown): GamePayload | null {
  if (!isObj(x)) return null
  const { id, type, status, settings, playerIds, startedAt, finishedAt, winnerPlayerId, darts } = x
  if (!isStr(id) || !isStr(startedAt) || !isStr(finishedAt)) return null
  if (!GAME_TYPES.includes(type as GameType)) return null
  if (status !== 'finished' && status !== 'abandoned') return null
  if (!isObj(settings)) return null
  if (!Array.isArray(playerIds) || playerIds.length < 1 || playerIds.length > 6) return null
  if (!playerIds.every(isStr)) return null
  if (new Set(playerIds).size !== playerIds.length) return null
  if (winnerPlayerId !== null && (!isStr(winnerPlayerId) || !playerIds.includes(winnerPlayerId))) return null
  const tied = x.tiedPlayerIds
  if (tied !== undefined) {
    if (!Array.isArray(tied) || !tied.every((t) => isStr(t) && playerIds.includes(t))) return null
    if (new Set(tied).size !== tied.length) return null
  }
  if (!Array.isArray(darts) || darts.length > MAX_DARTS) return null
  const rows: DartRow[] = []
  for (const d of darts) {
    const row = parseDart(d, playerIds)
    if (!row) return null
    rows.push(row)
  }
  return {
    id,
    type: type as GameType,
    status,
    settings: settings as unknown as GamePayload['settings'],
    playerIds,
    startedAt,
    finishedAt,
    winnerPlayerId,
    ...(tied !== undefined ? { tiedPlayerIds: tied as string[] } : {}),
    darts: rows,
  }
}
