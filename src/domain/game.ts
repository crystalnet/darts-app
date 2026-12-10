// Wire format converters for API + outbox.
import { deriveAtc } from './atc';
import type { AtcGame, AtcRing, AtcSettings, DartRow, GamePayload, X01Game } from './types';

export type { DartRow, GamePayload };

export function x01ToPayload(
  g: X01Game,
  status: GamePayload['status'],
  winnerId: string | null,
): GamePayload {
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: t.leg,
    playerId: t.playerId,
    turn: t.turn,
    dartNo: t.dartNo,
    segment: t.dart.segment,
    multiplier: t.dart.multiplier,
    score: t.score,
    isBust: t.isBust,
    remainingBefore: t.remainingBefore,
  }));
  return {
    id: g.id,
    type: 'x01',
    status,
    settings: g.settings,
    playerIds: g.playerIds,
    startedAt: g.startedAt,
    finishedAt: new Date().toISOString(),
    winnerPlayerId: winnerId,
    darts,
  };
}

export const atcRing = (s: AtcSettings): AtcRing => s.ring ?? 'any';

/**
 * Multiplier stored for an ATC hit: 1 any, 2 double, 3 triple. The bull has no triple,
 * so a triple-mode bull is stored as a single bull ({25,1}); a double-mode bull is {25,2}.
 */
function hitMultiplier(ring: AtcRing, target: number): 1 | 2 | 3 {
  if (ring === 'double') return 2;
  if (ring === 'triple') return target === 25 ? 1 : 3;
  return 1;
}

export function atcToPayload(g: AtcGame, status: GamePayload['status']): GamePayload {
  const ring = atcRing(g.settings);
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: 1,
    playerId: t.playerId,
    turn: t.turn,
    dartNo: t.dartNo,
    segment: t.target,
    multiplier: t.hit ? hitMultiplier(ring, t.target) : 0,
    score: 0,
    isBust: false,
    remainingBefore: null,
  }));
  // Sole winner only; ties and abandoned games have no winner.
  const { winnerIds } = deriveAtc(g);
  const winnerPlayerId = status === 'finished' && winnerIds.length === 1 ? winnerIds[0] : null;
  return {
    id: g.id,
    type: 'atc',
    status,
    settings: g.settings,
    playerIds: g.playerIds,
    startedAt: g.startedAt,
    finishedAt: new Date().toISOString(),
    winnerPlayerId,
    darts,
  };
}
