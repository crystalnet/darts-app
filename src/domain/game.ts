// Wire format converters for API + outbox.
import { deriveAtc } from './atc';
import type { AtcGame, DartRow, GamePayload, X01Game } from './types';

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

export function atcToPayload(g: AtcGame, status: GamePayload['status']): GamePayload {
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: 1,
    playerId: t.playerId,
    turn: t.turn,
    dartNo: t.dartNo,
    segment: t.target,
    multiplier: t.hit ? 1 : 0,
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
