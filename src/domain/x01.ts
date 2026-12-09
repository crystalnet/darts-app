import { dartScore, isDouble } from './darts';
import type { Dart, X01Game, X01Throw, X01View } from './types';

interface Cursor {
  leg: number;
  playerIdx: number;
  turn: number; // 1-based turn of the current player in this leg
  dartNo: 1 | 2 | 3;
  turnDarts: Dart[];
  turnStartRemaining: number;
  turnStartedIn: boolean;
  remaining: Record<string, number>;
  isIn: Record<string, boolean>; // doubled in during the current leg
  turnsTaken: Record<string, number>;
  legsWon: Record<string, number>;
  finished: boolean;
  winnerId: string | null;
}

function startLeg(g: X01Game, c: Cursor, leg: number): void {
  c.leg = leg;
  c.playerIdx = (leg - 1) % g.playerIds.length; // leg L starts with playerIds[(L-1) % n]
  for (const id of g.playerIds) {
    c.remaining[id] = g.settings.start;
    c.isIn[id] = !g.settings.doubleIn;
    c.turnsTaken[id] = 0;
  }
  beginTurn(g, c);
}

function beginTurn(g: X01Game, c: Cursor): void {
  const id = g.playerIds[c.playerIdx];
  c.turn = ++c.turnsTaken[id];
  c.dartNo = 1;
  c.turnDarts = [];
  c.turnStartRemaining = c.remaining[id];
  c.turnStartedIn = c.isIn[id];
}

/** Score and bust outcome of throwing `d` with `remaining` points left (already doubled in). */
export function applyX01Dart(
  remaining: number,
  d: Dart,
  doubleOut: boolean,
): { score: number; isBust: boolean } {
  const score = dartScore(d);
  const after = remaining - score;
  const isBust = after < 0 || (doubleOut && (after === 1 || (after === 0 && !isDouble(d))));
  return { score, isBust };
}

/** Score and bust outcome of throwing `d` at the current cursor position. */
function evaluate(g: X01Game, c: Cursor, d: Dart) {
  const id = g.playerIds[c.playerIdx];
  const before = c.remaining[id];
  const nowIn = c.isIn[id] || isDouble(d);
  // a dart before doubling in scores nothing and cannot bust
  const { score, isBust } = nowIn
    ? applyX01Dart(before, d, g.settings.doubleOut)
    : { score: 0, isBust: false };
  return { id, before, score, isBust };
}

/** Apply a recorded throw to the cursor (used by replay). */
function apply(g: X01Game, c: Cursor, t: X01Throw): void {
  const id = g.playerIds[c.playerIdx];
  if (isDouble(t.dart)) c.isIn[id] = true;
  c.turnDarts.push(t.dart);

  if (t.isBust) {
    // whole turn counts as 0: roll back to the turn's start
    c.remaining[id] = c.turnStartRemaining;
    c.isIn[id] = c.turnStartedIn;
  } else {
    c.remaining[id] = t.remainingBefore - t.score;
  }

  if (!t.isBust && c.remaining[id] === 0) {
    c.legsWon[id]++;
    if (c.legsWon[id] >= g.settings.legsToWin) {
      c.finished = true;
      c.winnerId = id;
    } else {
      startLeg(g, c, c.leg + 1);
    }
  } else if (t.isBust || t.dartNo === 3) {
    c.playerIdx = (c.playerIdx + 1) % g.playerIds.length;
    beginTurn(g, c);
  } else {
    c.dartNo = (t.dartNo + 1) as 2 | 3;
  }
}

function replay(g: X01Game): Cursor {
  const c: Cursor = {
    leg: 1,
    playerIdx: 0,
    turn: 1,
    dartNo: 1,
    turnDarts: [],
    turnStartRemaining: g.settings.start,
    turnStartedIn: !g.settings.doubleIn,
    remaining: {},
    isIn: {},
    turnsTaken: {},
    legsWon: Object.fromEntries(g.playerIds.map((id) => [id, 0])),
    finished: false,
    winnerId: null,
  };
  startLeg(g, c, 1);
  for (const t of g.throws) apply(g, c, t);
  return c;
}

export function deriveX01(g: X01Game): X01View {
  const c = replay(g);
  return {
    leg: c.leg,
    currentPlayerId: g.playerIds[c.playerIdx],
    dartNo: c.dartNo,
    turnDarts: c.turnDarts,
    remaining: c.remaining,
    legsWon: c.legsWon,
    finished: c.finished,
    winnerId: c.winnerId,
  };
}

export function addX01Dart(g: X01Game, d: Dart): X01Game {
  const c = replay(g);
  if (c.finished) return g;
  const { id, before, score, isBust } = evaluate(g, c, d);
  const t: X01Throw = {
    leg: c.leg,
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

export function undoX01(g: X01Game): X01Game {
  return { ...g, throws: g.throws.slice(0, -1) };
}
