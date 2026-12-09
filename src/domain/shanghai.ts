import type { Multiplier } from './types';

export interface ShanghaiSettings {
  rounds: 7 | 20;
}

export interface ShanghaiThrow {
  round: number;
  playerId: string;
  dartNo: 1 | 2 | 3;
  multiplier: Multiplier;
}

export interface ShanghaiGame {
  id: string;
  settings: ShanghaiSettings;
  playerIds: string[];
  throws: ShanghaiThrow[];
  startedAt: string;
}

export interface ShanghaiView {
  round: number;
  currentPlayerId: string;
  dartNo: 1 | 2 | 3;
  /** multipliers of the darts already thrown in the current turn */
  turnMultipliers: Multiplier[];
  totals: Record<string, number>;
  finished: boolean;
  winnerIds: string[];
  shanghaiBy: string | null;
}

/**
 * Replays all throws. Round n: every player throws 3 darts at number n, in seating order.
 * A turn holding a single, a double and a triple is a Shanghai and ends the game at once.
 * When the game finishes, round/currentPlayerId/dartNo/turnMultipliers keep pointing at the
 * last dart, so undoing it reopens the game in exactly that position.
 */
function replay(g: ShanghaiGame): ShanghaiView {
  const ids = g.playerIds;
  const totals: Record<string, number> = {};
  for (const id of ids) totals[id] = 0;

  let round = 1;
  let cur = 0;
  let turn: Multiplier[] = [];
  let finished = false;
  let shanghaiBy: string | null = null;
  let lastDartNo: 1 | 2 | 3 = 1;

  for (const t of g.throws) {
    if (finished) break;
    const id = ids[cur];
    totals[id] += round * t.multiplier;
    turn.push(t.multiplier);
    lastDartNo = turn.length as 1 | 2 | 3;
    if (turn.length < 3) continue;

    if ([1, 2, 3].every((m) => turn.includes(m as Multiplier))) {
      finished = true;
      shanghaiBy = id;
      break;
    }
    if (cur === ids.length - 1 && round === g.settings.rounds) {
      finished = true;
      break;
    }
    // next turn
    turn = [];
    cur++;
    if (cur === ids.length) {
      cur = 0;
      round++;
    }
  }

  let winnerIds: string[] = [];
  if (finished) {
    if (shanghaiBy) winnerIds = [shanghaiBy];
    else {
      const best = Math.max(...ids.map((p) => totals[p]));
      winnerIds = ids.filter((p) => totals[p] === best);
    }
  }

  return {
    round,
    currentPlayerId: ids[cur],
    dartNo: finished ? lastDartNo : ((turn.length + 1) as 1 | 2 | 3),
    turnMultipliers: turn,
    totals,
    finished,
    winnerIds,
    shanghaiBy,
  };
}

export function deriveShanghai(g: ShanghaiGame): ShanghaiView {
  return replay(g);
}

/** Records a dart for the current player. No-op once the game is finished. */
export function addShanghaiDart(g: ShanghaiGame, m: Multiplier): ShanghaiGame {
  const v = replay(g);
  if (v.finished) return g;
  const t: ShanghaiThrow = {
    round: v.round,
    playerId: v.currentPlayerId,
    dartNo: v.dartNo,
    multiplier: m,
  };
  return { ...g, throws: [...g.throws, t] };
}

export function undoShanghai(g: ShanghaiGame): ShanghaiGame {
  if (g.throws.length === 0) return g;
  return { ...g, throws: g.throws.slice(0, -1) };
}
