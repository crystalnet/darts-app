import { x01ToPayload } from './game';
import { deriveAtc } from './atc';
import { derive121, type G121Game } from './game121';
import { playerStats } from './stats';
import { deriveX01 } from './x01';
import { deriveShanghai, type ShanghaiGame } from './shanghai';
import type { AtcGame, Dart, DartRow, GameDarts, Multiplier, X01Game, X01View } from './types';

/** One turn of a player, in throw order. A bust turn scores 0 and leaves the score unchanged. */
export interface X01TurnDetail {
  turn: number;
  darts: Dart[];
  total: number;
  /** score left after the turn */
  left: number;
  bust: boolean;
}

export interface X01PlayerDetail {
  playerId: string;
  remaining: number;
  threeDartAvg: number;
  first9Avg: number;
  highestTurn: number;
  dartsThrown: number;
  legsWon: number;
  /** turns of the current (or, for a finished game, last) leg */
  turns: X01TurnDetail[];
}

/** Details of one player in an X01 game. */
export function x01PlayerDetail(g: X01Game, playerId: string): X01PlayerDetail {
  return x01PlayerDetails(g)[playerId];
}

/** Details of every player; the game is replayed and converted once, not once per player. */
export function x01PlayerDetails(g: X01Game): Record<string, X01PlayerDetail> {
  const view = deriveX01(g);
  const status = view.finished ? 'finished' : 'abandoned';
  const darts = x01ToPayload(g, status, view.winnerId).darts;
  return Object.fromEntries(g.playerIds.map((id) => [id, detailFor(g, view, status, darts, id)]));
}

function detailFor(
  g: X01Game,
  view: X01View,
  status: 'finished' | 'abandoned',
  allDarts: DartRow[],
  playerId: string,
): X01PlayerDetail {
  const mine = g.throws.filter((t) => t.playerId === playerId);

  // Averages: same function as the Stats screen, fed with this player's darts of this game.
  const rows = allDarts.filter((d) => d.playerId === playerId);
  const gd: GameDarts = {
    gameId: g.id, type: 'x01', status, startedAt: g.startedAt,
    winnerPlayerId: view.winnerId, doubleOut: g.settings.doubleOut, bullFinish: false, settings: {}, darts: rows,
  };
  const { threeDartAvg, first9Avg } = playerStats([gd]).x01.totals;

  // Group by leg+turn (a turn is bust as a whole), then take the current leg for the list.
  const turnsByKey = new Map<string, typeof mine>();
  for (const t of mine) {
    const k = `${t.leg}:${t.turn}`;
    turnsByKey.set(k, [...(turnsByKey.get(k) ?? []), t]);
  }
  const all = [...turnsByKey.values()].map((ts) => {
    const bust = ts.some((t) => t.isBust);
    const total = bust ? 0 : ts.reduce((s, t) => s + t.score, 0);
    return { leg: ts[0].leg, turn: ts[0].turn, ts, bust, total, left: ts[0].remainingBefore - total };
  });

  return {
    playerId,
    remaining: view.remaining[playerId],
    threeDartAvg,
    first9Avg,
    highestTurn: all.reduce((m, t) => Math.max(m, t.total), 0),
    dartsThrown: mine.length,
    legsWon: view.legsWon[playerId] ?? 0,
    turns: all
      .filter((t) => t.leg === view.leg)
      .map((t) => ({ turn: t.turn, darts: t.ts.map((x) => x.dart), total: t.total, left: t.left, bust: t.bust })),
  };
}

export interface G121PlayerDetail {
  playerId: string;
  /** target of the running round */
  target: number;
  /** score left in the running round */
  remaining: number;
  roundsWon: number;
  dartsThisRound: number;
  /** highest target checked out; null before the first checkout */
  highestCheckout: number | null;
  /** finished rounds in which the player threw darts */
  rounds: { round: number; target: number; darts: number; won: boolean }[];
}

export function g121PlayerDetail(g: G121Game, playerId: string): G121PlayerDetail {
  return g121PlayerDetails(g)[playerId];
}

/** Details of every player; the game is replayed once. */
export function g121PlayerDetails(g: G121Game): Record<string, G121PlayerDetail> {
  const view = derive121(g);
  return Object.fromEntries(
    g.playerIds.map((id) => {
      const byRound = new Map<number, { round: number; target: number; darts: number; won: boolean }>();
      for (const t of g.throws) {
        if (t.playerId !== id || (t.round === view.round && !view.finished)) continue; // running round: not listed
        const r = byRound.get(t.round) ?? { round: t.round, target: 0, darts: 0, won: false };
        r.darts++;
        if (!t.isBust && t.remainingBefore - t.score === 0) r.won = true;
        byRound.set(t.round, r);
      }
      // the target of a round is what every player starts it with: the first throw's remainingBefore of that round
      for (const r of byRound.values()) r.target = g.throws.find((t) => t.round === r.round)!.remainingBefore;
      return [
        id,
        {
          playerId: id,
          target: view.target,
          remaining: view.remaining[id],
          roundsWon: view.roundsWon[id],
          dartsThisRound: view.dartsThisRound[id],
          highestCheckout: view.highestCheckout[id],
          rounds: [...byRound.values()],
        },
      ];
    }),
  );
}

export interface AtcPlayerDetail {
  playerId: string;
  /** null once all targets are done */
  target: number | null;
  dartsThrown: number;
  /** turns started */
  turns: number;
  hits: number;
  /** null before the first dart */
  hitRate: number | null;
  /** darts thrown at each target so far, in order; done = target was hit */
  perTarget: { target: number; darts: number; done: boolean }[];
}

export function atcPlayerDetail(g: AtcGame, playerId: string): AtcPlayerDetail {
  const view = deriveAtc(g);
  const mine = g.throws.filter((t) => t.playerId === playerId);
  const hits = mine.filter((t) => t.hit).length;
  const per = new Map<number, { target: number; darts: number; done: boolean }>();
  for (const t of mine) {
    const e = per.get(t.target) ?? { target: t.target, darts: 0, done: false };
    e.darts++;
    if (t.hit) e.done = true;
    per.set(t.target, e);
  }
  return {
    playerId,
    target: view.target[playerId],
    dartsThrown: mine.length,
    turns: view.turns[playerId],
    hits,
    hitRate: mine.length ? hits / mine.length : null,
    perTarget: [...per.values()],
  };
}

import { hitsTarget, targetLabel, type HalveItGame } from './halveIt';

export interface HalveItTurnDetail {
  round: number;
  /** the round's target, e.g. `20` or `Any double` */
  label: string;
  darts: Dart[];
  /** points added; 0 when halved */
  points: number;
  halved: boolean;
  /** total after the turn */
  total: number;
}

export interface HalveItPlayerDetail {
  playerId: string;
  total: number;
  halvedCount: number;
  /** completed turns only, in order */
  turns: HalveItTurnDetail[];
}

export function halveItPlayerDetail(g: HalveItGame, playerId: string): HalveItPlayerDetail {
  const mine = g.throws.filter((t) => t.playerId === playerId);
  const turns: HalveItTurnDetail[] = [];
  let total = 0;
  // a player throws exactly 3 darts per round, so chunks of 3 are their turns
  for (let i = 0; i + 3 <= mine.length; i += 3) {
    const chunk = mine.slice(i, i + 3);
    const target = g.settings.targets[chunk[0].round - 1];
    const hits = chunk.filter((t) => hitsTarget(target, t.dart));
    const points = hits.reduce((s, t) => s + t.dart.segment * t.dart.multiplier, 0);
    const halved = hits.length === 0;
    total = halved ? Math.floor(total / 2) : total + points;
    turns.push({ round: chunk[0].round, label: targetLabel(target), darts: chunk.map((t) => t.dart), points, halved, total });
  }
  return { playerId, total, halvedCount: turns.filter((t) => t.halved).length, turns };
}

export interface ShanghaiPlayerDetail {
  playerId: string;
  total: number;
  /** turns holding a single, a double and a triple (the game ends on the first) */
  shanghais: number;
  /** score per round the player has thrown in, in order */
  rounds: { round: number; score: number }[];
}

export function shanghaiPlayerDetail(g: ShanghaiGame, playerId: string): ShanghaiPlayerDetail {
  const byRound = new Map<number, number[]>();
  for (const t of g.throws) {
    if (t.playerId !== playerId) continue;
    byRound.set(t.round, [...(byRound.get(t.round) ?? []), t.multiplier]);
  }
  const rounds = [...byRound].map(([round, ms]) => ({ round, score: round * ms.reduce((a, m) => a + m, 0) }));
  const shanghais = [...byRound.values()].filter((ms) => ms.length === 3 && [1, 2, 3].every((m) => ms.includes(m as Multiplier))).length;
  return { playerId, total: deriveShanghai(g).totals[playerId], shanghais, rounds };
}
