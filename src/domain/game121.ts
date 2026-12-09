import type { Dart } from './types';
import { applyX01Dart } from './x01';

export type DartLimit = 9 | 12 | 15 | null;

export interface G121Settings {
  start: 121;
  dartLimit: DartLimit;
  roundsToWin: number;
  soloRounds: number;
}

export interface G121Throw {
  round: number;
  playerId: string;
  turn: number;
  dartNo: 1 | 2 | 3;
  dart: Dart;
  score: number;
  remainingBefore: number;
  isBust: boolean;
}

export interface G121Game {
  id: string;
  settings: G121Settings;
  playerIds: string[];
  throws: G121Throw[];
  startedAt: string;
}

export interface G121View {
  round: number;
  target: number;
  currentPlayerId: string;
  dartNo: 1 | 2 | 3;
  turnDarts: Dart[];
  remaining: Record<string, number>;
  dartsThisRound: Record<string, number>;
  roundsWon: Record<string, number>;
  highestCheckout: Record<string, number | null>;
  finished: boolean;
  winnerIds: string[];
}

interface Cursor extends G121View {
  playerIdx: number;
  turn: number; // 1-based turn of the current player in this round
  turnStartRemaining: number;
  turnsTaken: Record<string, number>;
}

function startRound(g: G121Game, c: Cursor, round: number, target: number): void {
  c.round = round;
  c.target = target;
  c.playerIdx = (round - 1) % g.playerIds.length; // round r starts with playerIds[(r-1) % n]
  for (const id of g.playerIds) {
    c.remaining[id] = target;
    c.dartsThisRound[id] = 0;
    c.turnsTaken[id] = 0;
  }
  beginTurn(g, c);
}

function beginTurn(g: G121Game, c: Cursor): void {
  const id = g.playerIds[c.playerIdx];
  c.turn = ++c.turnsTaken[id];
  c.dartNo = 1;
  c.turnDarts = [];
  c.turnStartRemaining = c.remaining[id];
}

const limitOf = (g: G121Game) => g.settings.dartLimit ?? Infinity;

/** Next player (after the current one) who still has darts left this round. */
function nextPlayerIdx(g: G121Game, c: Cursor): number {
  const n = g.playerIds.length;
  for (let k = 1; k <= n; k++) {
    const i = (c.playerIdx + k) % n;
    if (c.dartsThisRound[g.playerIds[i]] < limitOf(g)) return i;
  }
  return c.playerIdx;
}

/** Apply a recorded throw to the cursor (used by replay). */
function apply(g: G121Game, c: Cursor, t: G121Throw): void {
  const id = g.playerIds[c.playerIdx];
  c.dartsThisRound[id]++;
  c.turnDarts.push(t.dart);
  // a bust reverts the whole turn to its starting score
  c.remaining[id] = t.isBust ? c.turnStartRemaining : t.remainingBefore - t.score;

  const checkedOut = !t.isBust && c.remaining[id] === 0;
  const allUsed = g.playerIds.every((p) => c.dartsThisRound[p] >= limitOf(g));

  if (checkedOut || allUsed) {
    if (checkedOut) {
      c.roundsWon[id]++;
      const prev = c.highestCheckout[id];
      if (prev === null || c.target > prev) c.highestCheckout[id] = c.target;
    }
    const solo = g.playerIds.length === 1;
    const over = solo
      ? c.round >= g.settings.soloRounds
      : checkedOut && c.roundsWon[id] >= g.settings.roundsToWin;
    if (over) {
      c.finished = true;
      c.winnerIds = [id];
      return;
    }
    startRound(g, c, c.round + 1, checkedOut ? c.target + 1 : Math.max(121, c.target - 1));
  } else if (t.isBust || t.dartNo === 3 || c.dartsThisRound[id] >= limitOf(g)) {
    // a bust shortens a turn, so the limit can be reached mid-turn: end it then too
    c.playerIdx = nextPlayerIdx(g, c);
    beginTurn(g, c);
  } else {
    c.dartNo = (t.dartNo + 1) as 2 | 3;
  }
}

function replay(g: G121Game): Cursor {
  const c: Cursor = {
    round: 1,
    target: g.settings.start,
    currentPlayerId: '',
    dartNo: 1,
    turnDarts: [],
    remaining: {},
    dartsThisRound: {},
    roundsWon: Object.fromEntries(g.playerIds.map((id) => [id, 0])),
    highestCheckout: Object.fromEntries(g.playerIds.map((id) => [id, null])),
    finished: false,
    winnerIds: [],
    playerIdx: 0,
    turn: 1,
    turnStartRemaining: g.settings.start,
    turnsTaken: {},
  };
  startRound(g, c, 1, g.settings.start);
  for (const t of g.throws) {
    if (c.finished) break;
    apply(g, c, t);
  }
  c.currentPlayerId = g.playerIds[c.playerIdx];
  return c;
}

export function derive121(g: G121Game): G121View {
  const c = replay(g);
  return {
    round: c.round,
    target: c.target,
    currentPlayerId: c.currentPlayerId,
    dartNo: c.dartNo,
    turnDarts: c.turnDarts,
    remaining: c.remaining,
    dartsThisRound: c.dartsThisRound,
    roundsWon: c.roundsWon,
    highestCheckout: c.highestCheckout,
    finished: c.finished,
    winnerIds: c.winnerIds,
  };
}

/** Records a dart for the current player. No-op once the game is finished. */
export function add121Dart(g: G121Game, d: Dart): G121Game {
  const c = replay(g);
  if (c.finished) return g;
  const id = c.currentPlayerId;
  const before = c.remaining[id];
  const { score, isBust } = applyX01Dart(before, d, true);
  const t: G121Throw = {
    round: c.round,
    playerId: id,
    turn: c.turn,
    dartNo: c.dartNo,
    dart: d,
    score,
    remainingBefore: before,
    isBust,
  };
  return { ...g, throws: [...g.throws, t] };
}

export function undo121(g: G121Game): G121Game {
  if (g.throws.length === 0) return g;
  return { ...g, throws: g.throws.slice(0, -1) };
}
