import { dartLabel } from './darts';
import { newGameStats } from './statsGames';
import type {
  AtcGameStats,
  AtcRing,
  AtcStatsBlock,
  DartRow,
  GameDarts,
  PlayerStats,
  X01GameStats,
} from './types';

type X01Totals = PlayerStats['x01']['totals'];

const byOrder = (a: DartRow, b: DartRow) => a.leg - b.leg || a.turn - b.turn || a.dartNo - b.dartNo;
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Turns grouped by leg: leg -> turn -> darts (in throw order). */
function groupTurns(darts: DartRow[]): Map<number, DartRow[][]> {
  const legs = new Map<number, DartRow[][]>();
  const byTurn = new Map<string, DartRow[]>();
  for (const d of [...darts].sort(byOrder)) {
    const key = `${d.leg}:${d.turn}`;
    let t = byTurn.get(key);
    if (!t) {
      t = [];
      byTurn.set(key, t);
      if (!legs.has(d.leg)) legs.set(d.leg, []);
      legs.get(d.leg)!.push(t);
    }
    t.push(d);
  }
  return legs;
}

/** A bust turn scores 0 as a whole; its darts still count as thrown. */
const turnScore = (t: DartRow[]) => (t.some((d) => d.isBust) ? 0 : t.reduce((s, d) => s + d.score, 0));
const finishes = (d: DartRow) => !d.isBust && d.remainingBefore !== null && d.remainingBefore - d.score === 0;
/** Doubles a player can be on: even 2–40 or the bull. */
const isCheckoutRange = (r: number | null) => r !== null && ((r >= 2 && r <= 40 && r % 2 === 0) || r === 50);

interface X01Acc {
  stats: X01GameStats;
  score: number;
  darts: number;
  f9Score: number;
  f9Darts: number;
}

function x01Game(g: GameDarts): X01Acc {
  const acc: X01Acc = {
    stats: {
      gameId: g.gameId, startedAt: g.startedAt, threeDartAvg: 0, first9Avg: 0,
      checkoutAttempts: 0, checkoutHits: 0, highestCheckout: null, c100: 0, c140: 0, c180: 0, dartsPerLegWon: [],
    },
    score: 0, darts: 0, f9Score: 0, f9Darts: 0,
  };
  const s = acc.stats;
  const finished = g.status === 'finished';

  for (const turns of groupTurns(g.darts).values()) {
    turns.forEach((t, i) => {
      const score = turnScore(t);
      acc.score += score;
      acc.darts += t.length;
      if (i < 3) { acc.f9Score += score; acc.f9Darts += t.length; }
      if (score === 180) s.c180++;
      else if (score >= 140) s.c140++;
      else if (score >= 100) s.c100++;
      if (finished && g.doubleOut) {
        for (const d of t) {
          if (!isCheckoutRange(d.remainingBefore)) continue;
          s.checkoutAttempts++;
          if (finishes(d)) s.checkoutHits++;
        }
      }
    });
    // The player won the leg if their final dart in it finished the leg.
    const last = turns[turns.length - 1];
    if (finished && finishes(last[last.length - 1])) {
      s.dartsPerLegWon.push(turns.reduce((n, t) => n + t.length, 0));
      const start = last[0].remainingBefore!;
      if (s.highestCheckout === null || start > s.highestCheckout) s.highestCheckout = start;
    }
  }
  s.threeDartAvg = acc.darts ? (acc.score / acc.darts) * 3 : 0;
  s.first9Avg = acc.f9Darts ? (acc.f9Score / acc.f9Darts) * 3 : 0;
  return acc;
}

function atcGame(g: GameDarts): AtcGameStats {
  const thrown: Record<number, number> = {};
  const hit = new Set<number>();
  for (const d of g.darts) {
    thrown[d.segment] = (thrown[d.segment] ?? 0) + 1;
    if (d.multiplier > 0) hit.add(d.segment);
  }
  const dartsPerTarget: Record<number, number> = {};
  for (const t of hit) dartsPerTarget[t] = thrown[t];
  const completed = Array.from({ length: 20 }, (_, i) => i + 1).every((t) => hit.has(t)) && (!g.bullFinish || hit.has(25));
  return { gameId: g.gameId, startedAt: g.startedAt, totalDarts: completed ? g.darts.length : null, dartsPerTarget };
}

export function playerStats(games: GameDarts[]): PlayerStats {
  const sorted = [...games].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const accs = sorted.filter((g) => g.type === 'x01').map(x01Game);
  const atcGames = sorted.filter((g) => g.type === 'atc');

  const segmentHits: Record<string, number> = {};
  for (const g of sorted) {
    if (g.type !== 'x01') continue;
    for (const d of g.darts) {
      const label = dartLabel({ segment: d.segment, multiplier: d.multiplier as 0 | 1 | 2 | 3 });
      segmentHits[label] = (segmentHits[label] ?? 0) + 1;
    }
  }

  // Totals are computed over all darts, not as an average of game averages.
  const sum = (f: (a: X01Acc) => number) => accs.reduce((n, a) => n + f(a), 0);
  const darts = sum((a) => a.darts);
  const f9Darts = sum((a) => a.f9Darts);
  const attempts = sum((a) => a.stats.checkoutAttempts);
  const hits = sum((a) => a.stats.checkoutHits);
  const legDarts = accs.flatMap((a) => a.stats.dartsPerLegWon);
  const checkouts = accs.map((a) => a.stats.highestCheckout).filter((h): h is number => h !== null);
  const totals: X01Totals = {
    threeDartAvg: darts ? (sum((a) => a.score) / darts) * 3 : 0,
    first9Avg: f9Darts ? (sum((a) => a.f9Score) / f9Darts) * 3 : 0,
    checkoutAttempts: attempts,
    checkoutHits: hits,
    checkoutPct: attempts ? (hits / attempts) * 100 : null,
    highestCheckout: checkouts.length ? Math.max(...checkouts) : null,
    c100: sum((a) => a.stats.c100),
    c140: sum((a) => a.stats.c140),
    c180: sum((a) => a.stats.c180),
    avgDartsPerLeg: legDarts.length ? mean(legDarts) : null,
  };

  const atcBlock = (list: GameDarts[]): AtcStatsBlock => {
    const atc = list.map(atcGame);
    const perTarget = new Map<number, number[]>();
    for (const a of atc) {
      for (const [t, n] of Object.entries(a.dartsPerTarget)) {
        const ns = perTarget.get(Number(t)) ?? [];
        ns.push(n);
        perTarget.set(Number(t), ns);
      }
    }
    const avgDartsPerTarget: Record<number, number> = {};
    for (const [t, ns] of perTarget) avgDartsPerTarget[t] = mean(ns);
    // ATC dart: multiplier > 0 = hit on the current target
    const thrown = [0, 0, 0];
    const hitCount = [0, 0, 0];
    for (const g of list) {
      for (const d of g.darts) {
        thrown[d.dartNo - 1]++;
        if (d.multiplier > 0) hitCount[d.dartNo - 1]++;
      }
    }
    const rate = (i: number) => (thrown[i] ? hitCount[i] / thrown[i] : null);
    const hitRateByDart: [number | null, number | null, number | null] = [rate(0), rate(1), rate(2)];

    const bests = atc
      .filter((_, i) => list[i].status === 'finished')
      .map((a) => a.totalDarts)
      .filter((n): n is number => n !== null);

    return { games: atc, best: bests.length ? Math.min(...bests) : null, avgDartsPerTarget, hitRateByDart };
  };
  const ringOf = (g: GameDarts): AtcRing => (g.settings.ring === 'double' || g.settings.ring === 'triple' ? g.settings.ring : 'any');

  return {
    x01: { games: accs.map((a) => a.stats), totals, segmentHits },
    atc: {
      any: atcBlock(atcGames.filter((g) => ringOf(g) === 'any')),
      double: atcBlock(atcGames.filter((g) => ringOf(g) === 'double')),
      triple: atcBlock(atcGames.filter((g) => ringOf(g) === 'triple')),
    },
    ...newGameStats(sorted),
  };
}
