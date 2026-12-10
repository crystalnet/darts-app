// Wire format converters for API + outbox.
import { deriveAtc } from './atc';
import { derive121, type G121Game } from './game121';
import { deriveHalveIt, hitsTarget, type HalveItGame } from './halveIt';
import { deriveShanghai, type ShanghaiGame } from './shanghai';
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
    ...(status === 'finished' && winnerIds.length > 1 ? { tiedPlayerIds: winnerIds } : {}),
    darts,
  };
}

// ---- 121, Shanghai, Halve-It ----

/** Sole winner -> winnerPlayerId; two or more -> tiedPlayerIds; abandoned -> neither. */
function outcome(status: GamePayload['status'], winnerIds: string[]) {
  const finished = status === 'finished';
  return {
    winnerPlayerId: finished && winnerIds.length === 1 ? winnerIds[0] : null,
    ...(finished && winnerIds.length > 1 ? { tiedPlayerIds: winnerIds } : {}),
  };
}

export function g121ToPayload(g: G121Game, status: GamePayload['status']): GamePayload {
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: t.round,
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
    type: '121',
    status,
    settings: { ...g.settings },
    playerIds: g.playerIds,
    startedAt: g.startedAt,
    finishedAt: new Date().toISOString(),
    ...outcome(status, derive121(g).winnerIds),
    darts,
  };
}

export function shanghaiToPayload(g: ShanghaiGame, status: GamePayload['status']): GamePayload {
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: t.round,
    playerId: t.playerId,
    turn: t.round,
    dartNo: t.dartNo,
    // a miss has no number on the wire: {0,0}
    segment: t.multiplier === 0 ? 0 : t.round,
    multiplier: t.multiplier,
    score: t.round * t.multiplier,
    isBust: false,
    remainingBefore: null,
  }));
  return {
    id: g.id,
    type: 'shanghai',
    status,
    settings: { ...g.settings },
    playerIds: g.playerIds,
    startedAt: g.startedAt,
    finishedAt: new Date().toISOString(),
    ...outcome(status, deriveShanghai(g).winnerIds),
    darts,
  };
}

export function halveItToPayload(g: HalveItGame, status: GamePayload['status']): GamePayload {
  const darts: DartRow[] = g.throws.map((t) => ({
    leg: t.round,
    playerId: t.playerId,
    turn: t.round,
    dartNo: t.dartNo,
    segment: t.dart.segment,
    multiplier: t.dart.multiplier,
    // only darts on the round's target count
    score: hitsTarget(g.settings.targets[t.round - 1], t.dart) ? t.dart.segment * t.dart.multiplier : 0,
    isBust: false,
    remainingBefore: null,
  }));
  return {
    id: g.id,
    type: 'halveit',
    status,
    settings: { targets: g.settings.targets },
    playerIds: g.playerIds,
    startedAt: g.startedAt,
    finishedAt: new Date().toISOString(),
    ...outcome(status, deriveHalveIt(g).winnerIds),
    darts,
  };
}
