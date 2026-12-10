import type {
  DartRow,
  G121GameStats,
  G121LimitKey,
  G121StatsBlock,
  GameDarts,
  HalveItGameStats,
  PlayerStats,
  ShanghaiGameStats,
} from './types';

const finished = (g: GameDarts) => g.status === 'finished';
const max = (xs: number[]) => (xs.length ? Math.max(...xs) : null);

/** A game's darts grouped by round (stored as `leg`), rounds in ascending order, darts in throw order. */
function byRound(g: GameDarts): DartRow[][] {
  const rounds = new Map<number, DartRow[]>();
  for (const d of g.darts) {
    if (!rounds.has(d.leg)) rounds.set(d.leg, []);
    rounds.get(d.leg)!.push(d);
  }
  return [...rounds.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, ds]) => ds.sort((a, b) => a.turn - b.turn || a.dartNo - b.dartNo));
}

// ---- 121 ----
const limitKey = (g: GameDarts): G121LimitKey => {
  const l = g.settings.dartLimit;
  return l === 9 || l === 12 || l === 15 ? (String(l) as G121LimitKey) : 'off';
};

function g121Game(g: GameDarts) {
  let highest: number | null = null;
  let checkouts = 0;
  let checkoutDarts = 0;
  const rounds = byRound(g);
  for (const ds of rounds) {
    // a round's target is the first dart's remaining score; it is checked out by a non-bust dart reaching 0
    const target = ds[0].remainingBefore;
    if (target === null || !ds.some((d) => !d.isBust && d.remainingBefore !== null && d.remainingBefore - d.score === 0)) continue;
    checkouts++;
    checkoutDarts += ds.length;
    if (highest === null || target > highest) highest = target;
  }
  const stats: G121GameStats = { gameId: g.gameId, startedAt: g.startedAt, highestCheckout: highest, rounds: rounds.length, checkouts };
  return { stats, checkoutDarts };
}

function g121Block(list: GameDarts[]): G121StatsBlock {
  const all = list.map(g121Game);
  const done = all.filter((_, i) => finished(list[i]));
  const rounds = done.reduce((n, a) => n + a.stats.rounds, 0);
  const hits = done.reduce((n, a) => n + a.stats.checkouts, 0);
  // per-dart figure: abandoned games count too
  const checkouts = all.reduce((n, a) => n + a.stats.checkouts, 0);
  const darts = all.reduce((n, a) => n + a.checkoutDarts, 0);
  return {
    games: done.map((a) => a.stats),
    best: max(done.map((a) => a.stats.highestCheckout).filter((h): h is number => h !== null)),
    successRate: rounds ? hits / rounds : null,
    avgDartsPerCheckout: checkouts ? darts / checkouts : null,
  };
}

// ---- Shanghai ----
function shanghaiGame(g: GameDarts): ShanghaiGameStats {
  return {
    gameId: g.gameId,
    startedAt: g.startedAt,
    total: g.darts.reduce((s, d) => s + d.score, 0),
    // a round holding a single, a double and a triple
    shanghai: byRound(g).some((ds) => [1, 2, 3].every((m) => ds.some((d) => d.multiplier === m))),
  };
}

// ---- Halve-It ----
/** Replays the rounds in order: a completed turn without a scoring dart halves the total (rounded down). */
function halveItGame(g: GameDarts): HalveItGameStats {
  let total = 0;
  for (const ds of byRound(g)) {
    const points = ds.reduce((s, d) => s + d.score, 0);
    if (ds.some((d) => d.score > 0)) total += points;
    else if (ds.length >= 3) total = Math.floor(total / 2);
  }
  return { gameId: g.gameId, startedAt: g.startedAt, total };
}

export function newGameStats(sorted: GameDarts[]): Pick<PlayerStats, 'g121' | 'shanghai' | 'halveit'> {
  const of = (type: GameDarts['type']) => sorted.filter((g) => g.type === type);
  const keys: G121LimitKey[] = ['9', '12', '15', 'off'];
  const g121 = Object.fromEntries(keys.map((k) => [k, g121Block(of('121').filter((g) => limitKey(g) === k))])) as PlayerStats['g121'];

  const shanghai = of('shanghai').filter(finished).map(shanghaiGame);

  const halve = of('halveit');
  const halveDone = halve.filter(finished).map(halveItGame);
  // per-dart figure: abandoned games count too
  const thrown: number[] = [];
  const scored: number[] = [];
  for (const g of halve) {
    for (const d of g.darts) {
      const i = d.leg - 1;
      thrown[i] = (thrown[i] ?? 0) + 1;
      scored[i] = (scored[i] ?? 0) + (d.score > 0 ? 1 : 0);
    }
  }
  const hitRateByRound = Array.from({ length: thrown.length }, (_, i) => (thrown[i] ? scored[i] / thrown[i] : null));

  return {
    g121,
    shanghai: { games: shanghai, best: max(shanghai.map((s) => s.total)), shanghais: shanghai.filter((s) => s.shanghai).length },
    halveit: { games: halveDone, best: max(halveDone.map((h) => h.total)), hitRateByRound },
  };
}
