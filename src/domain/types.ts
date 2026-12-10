// Shared cross-module contracts for the darts app.
// Single source of truth for types used by domain logic, storage, API and UI.

// ---- Darts ----
/** 0 = miss, 1 single, 2 double, 3 triple */
export type Multiplier = 0 | 1 | 2 | 3;
/**
 * segment 0–20 or 25. Bull = {25,2}, outer bull = {25,1}.
 * X01 miss = {0,0}. ATC dart = {target,1} hit or {target,0} miss.
 */
export interface Dart {
  segment: number;
  multiplier: Multiplier;
}

// ---- X01 ----
export interface X01Settings {
  start: number;
  doubleOut: boolean;
  doubleIn: boolean;
  legsToWin: number;
}
/**
 * One thrown dart. On a bust, the busting dart has isBust=true; the whole turn
 * (same leg/player/turn) then counts as 0 for the player's remaining and stats.
 */
export interface X01Throw {
  leg: number;
  playerId: string;
  turn: number;
  dartNo: 1 | 2 | 3;
  dart: Dart;
  /** counted score: 0 if the player has not yet doubled in */
  score: number;
  remainingBefore: number;
  isBust: boolean;
}
export interface X01Game {
  id: string;
  settings: X01Settings;
  playerIds: string[];
  throws: X01Throw[];
  startedAt: string;
}
export interface X01View {
  leg: number;
  currentPlayerId: string;
  dartNo: 1 | 2 | 3;
  turnDarts: Dart[];
  remaining: Record<string, number>;
  legsWon: Record<string, number>;
  finished: boolean;
  winnerId: string | null;
}

// ---- Around the Clock ----
/** Which ring a hit must land in: anywhere on the number, only the double, or only the triple. */
export type AtcRing = 'any' | 'double' | 'triple';
export interface AtcSettings {
  bullFinish: boolean;
  /** omitted = 'any' (older games) */
  ring?: AtcRing;
}
export interface AtcThrow {
  playerId: string;
  turn: number;
  dartNo: 1 | 2 | 3;
  target: number;
  hit: boolean;
}
export interface AtcGame {
  id: string;
  settings: AtcSettings;
  playerIds: string[];
  throws: AtcThrow[];
  startedAt: string;
}
export interface AtcView {
  currentPlayerId: string;
  dartNo: 1 | 2 | 3;
  /** current target per player, null once the player completed all targets */
  target: Record<string, number | null>;
  dartsUsed: Record<string, number>;
  /** turns (up to 3 darts each) started per player */
  turns: Record<string, number>;
  finished: boolean;
  winnerIds: string[];
}

// ---- Wire format (API + outbox) ----
export type GameType = 'x01' | 'atc' | '121' | 'shanghai' | 'halveit';
export type GameStatus = 'finished' | 'abandoned';
export interface DartRow {
  leg: number;
  playerId: string;
  turn: number;
  dartNo: number;
  segment: number;
  multiplier: number;
  score: number;
  isBust: boolean;
  /** X01 only; null for ATC */
  remainingBefore: number | null;
}
export interface GamePayload {
  id: string;
  type: GameType;
  status: GameStatus;
  settings: X01Settings | AtcSettings | Record<string, unknown>;
  playerIds: string[];
  startedAt: string;
  finishedAt: string;
  /** null on a tie or abandoned game */
  winnerPlayerId: string | null;
  /** Finished game without a sole winner: the tied players. Subset of playerIds. */
  tiedPlayerIds?: string[];
  darts: DartRow[];
}
export interface Player {
  id: string;
  name: string;
  isMe: boolean;
}
export interface GameSummary {
  id: string;
  type: GameType;
  status: GameStatus;
  startedAt: string;
  winnerPlayerId: string | null;
  playerIds: string[];
  /** Finished games without a sole winner: the tied players (stored; derived for old ATC rows). */
  tiedPlayerIds?: string[];
}

// ---- Stats ----
export interface GameDarts {
  gameId: string;
  type: GameType;
  status: GameStatus;
  startedAt: string;
  winnerPlayerId: string | null;
  /** from the game's settings; false for ATC */
  doubleOut: boolean;
  /** from the game's settings; false for X01 */
  bullFinish: boolean;
  /** the game's parsed settings ({} if malformed) */
  settings: Record<string, unknown>;
  /** this player's darts only */
  darts: DartRow[];
}
export interface X01GameStats {
  gameId: string;
  startedAt: string;
  threeDartAvg: number;
  first9Avg: number;
  checkoutAttempts: number;
  checkoutHits: number;
  highestCheckout: number | null;
  c100: number;
  c140: number;
  c180: number;
  dartsPerLegWon: number[];
}
export interface AtcGameStats {
  gameId: string;
  startedAt: string;
  /** null if the player did not complete all targets */
  totalDarts: number | null;
  dartsPerTarget: Record<number, number>;
}
export interface AtcStatsBlock {
  games: AtcGameStats[];
  best: number | null;
  avgDartsPerTarget: Record<number, number>;
  /** share of hits for the 1st, 2nd and 3rd dart of a turn; null if never thrown */
  hitRateByDart: [number | null, number | null, number | null];
}
export type G121LimitKey = '9' | '12' | '15' | 'off';
export interface G121GameStats {
  gameId: string;
  startedAt: string;
  /** highest start score of a round this player checked out, null if none */
  highestCheckout: number | null;
  rounds: number;
  checkouts: number;
}
export interface G121StatsBlock {
  games: G121GameStats[];
  /** highest checkout over finished games */
  best: number | null;
  /** checkouts / rounds over finished games */
  successRate: number | null;
  /** darts thrown in checked-out rounds / checkouts, all games */
  avgDartsPerCheckout: number | null;
}
export interface ShanghaiGameStats {
  gameId: string;
  startedAt: string;
  total: number;
  shanghai: boolean;
}
export interface HalveItGameStats {
  gameId: string;
  startedAt: string;
  total: number;
}
export interface PlayerStats {
  x01: {
    games: X01GameStats[];
    totals: Omit<X01GameStats, 'gameId' | 'startedAt' | 'dartsPerLegWon'> & {
      checkoutPct: number | null;
      avgDartsPerLeg: number | null;
    };
    /** keyed by dartLabel, e.g. "T20", "D16", "5", "Bull", "Miss" */
    segmentHits: Record<string, number>;
  };
  /** games grouped by ring mode */
  atc: Record<AtcRing, AtcStatsBlock>;
  /** 121 grouped by dart limit ('off' = no limit); finished games only in games/best/successRate */
  g121: Record<G121LimitKey, G121StatsBlock>;
  shanghai: { games: ShanghaiGameStats[]; best: number | null; shanghais: number };
  halveit: {
    games: HalveItGameStats[];
    best: number | null;
    /** per round index: share of darts that scored; null if never thrown */
    hitRateByRound: (number | null)[];
  };
}
