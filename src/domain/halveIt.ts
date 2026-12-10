import type { Dart } from './types';

export type HalveItTarget =
  | { kind: 'number'; n: number }
  | { kind: 'double' }
  | { kind: 'triple' }
  | { kind: 'bull' };

export const DEFAULT_HALVE_IT_TARGETS: HalveItTarget[] = [
  { kind: 'number', n: 20 },
  { kind: 'number', n: 16 },
  { kind: 'double' },
  { kind: 'number', n: 14 },
  { kind: 'number', n: 18 },
  { kind: 'triple' },
  { kind: 'number', n: 17 },
  { kind: 'bull' },
];

export interface HalveItSettings {
  targets: HalveItTarget[];
}

export interface HalveItThrow {
  round: number;
  playerId: string;
  dartNo: 1 | 2 | 3;
  dart: Dart;
}

export interface HalveItGame {
  id: string;
  settings: HalveItSettings;
  playerIds: string[];
  throws: HalveItThrow[];
  startedAt: string;
}

export interface HalveItView {
  /** 1-based round (= index of the current target + 1) */
  round: number;
  target: HalveItTarget;
  currentPlayerId: string;
  dartNo: 1 | 2 | 3;
  /** darts already thrown in the current (incomplete) turn */
  turnDarts: Dart[];
  totals: Record<string, number>;
  /** player whose most recent completed turn halved their total, else null */
  lastTurnHalved: string | null;
  finished: boolean;
  winnerIds: string[];
}

export function hitsTarget(t: HalveItTarget, d: Dart): boolean {
  switch (t.kind) {
    case 'number':
      return d.segment === t.n && d.multiplier > 0;
    case 'double':
      return d.multiplier === 2; // includes the double bull
    case 'triple':
      return d.multiplier === 3;
    case 'bull':
      return d.segment === 25;
  }
}

export function targetLabel(t: HalveItTarget): string {
  switch (t.kind) {
    case 'number':
      return String(t.n);
    case 'double':
      return 'Any double';
    case 'triple':
      return 'Any triple';
    case 'bull':
      return 'Bull';
  }
}

/** Replays all throws to derive the current state. */
export function deriveHalveIt(g: HalveItGame): HalveItView {
  const { targets } = g.settings;
  const ids = g.playerIds;
  const totals: Record<string, number> = {};
  for (const id of ids) totals[id] = 0;

  let round = 0; // 0-based index into targets
  let cur = 0;
  let turnDarts: Dart[] = [];
  let turnHit = false;
  let turnPoints = 0;
  let lastTurnHalved: string | null = null;
  let finished = false;

  for (const t of g.throws) {
    if (finished) break;
    const id = ids[cur];
    turnDarts.push(t.dart);
    if (hitsTarget(targets[round], t.dart)) {
      turnHit = true;
      turnPoints += t.dart.segment * t.dart.multiplier;
    }
    if (turnDarts.length < 3) continue;

    // turn complete: score it, or halve the total if no dart was on target
    if (turnHit) {
      totals[id] += turnPoints;
      lastTurnHalved = null;
    } else {
      totals[id] = Math.floor(totals[id] / 2);
      lastTurnHalved = id;
    }
    turnDarts = [];
    turnHit = false;
    turnPoints = 0;
    cur++;
    if (cur === ids.length) {
      cur = 0;
      if (round === targets.length - 1) finished = true;
      else round++;
    }
  }

  let winnerIds: string[] = [];
  if (finished) {
    const best = Math.max(...ids.map((id) => totals[id]));
    winnerIds = ids.filter((id) => totals[id] === best);
  }
  return {
    round: round + 1,
    target: targets[round],
    currentPlayerId: ids[cur],
    dartNo: (turnDarts.length + 1) as 1 | 2 | 3,
    turnDarts,
    totals,
    lastTurnHalved,
    finished,
    winnerIds,
  };
}

/** Records a dart for the current player. No-op once the game is finished. */
export function addHalveItDart(g: HalveItGame, d: Dart): HalveItGame {
  const v = deriveHalveIt(g);
  if (v.finished) return g;
  const t: HalveItThrow = { round: v.round, playerId: v.currentPlayerId, dartNo: v.dartNo, dart: d };
  return { ...g, throws: [...g.throws, t] };
}

export function undoHalveIt(g: HalveItGame): HalveItGame {
  if (g.throws.length === 0) return g;
  return { ...g, throws: g.throws.slice(0, -1) };
}
