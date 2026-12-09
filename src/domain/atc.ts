import type { AtcGame, AtcSettings, AtcThrow, AtcView } from './types';

export type { AtcGame, AtcSettings, AtcThrow, AtcView };

/** Targets in order: 1..20, then 25 (bull) if bullFinish. */
function targetsFor(settings: AtcSettings): number[] {
  const t = Array.from({ length: 20 }, (_, i) => i + 1);
  if (settings.bullFinish) t.push(25);
  return t;
}

interface State {
  view: AtcView;
  /** 1-based turn number the current player is on */
  turn: number;
}

/** Replays all throws to derive the current state. */
function replay(g: AtcGame): State {
  const targets = targetsFor(g.settings);
  const ids = g.playerIds;
  const idx: Record<string, number> = {}; // index into targets; targets.length = done
  const darts: Record<string, number> = {};
  const turnsDone: Record<string, number> = {};
  const finishTurn: Record<string, number> = {};
  for (const id of ids) {
    idx[id] = 0;
    darts[id] = 0;
    turnsDone[id] = 0;
  }

  let cur = 0; // index into ids of the player to throw
  let dartNo = 1;
  let finished = false;

  const nextUnfinished = (from: number): number => {
    for (let k = 1; k <= ids.length; k++) {
      const i = (from + k) % ids.length;
      if (idx[ids[i]] < targets.length) return i;
    }
    return from;
  };

  for (const t of g.throws) {
    if (finished) break;
    const id = ids[cur];
    darts[id]++;
    if (t.hit) idx[id]++;
    const done = idx[id] >= targets.length;
    if (done) finishTurn[id] = turnsDone[id] + 1;
    if (done || dartNo === 3) {
      turnsDone[id]++;
      // Game ends once someone finished and every other player has had as many
      // turns as the earliest finisher (or has finished themselves).
      const finishers = ids.filter((p) => idx[p] >= targets.length);
      if (finishers.length > 0) {
        const round = Math.min(...finishers.map((p) => finishTurn[p]));
        finished = ids.every((p) => idx[p] >= targets.length || turnsDone[p] >= round);
      }
      if (!finished) cur = nextUnfinished(cur);
      dartNo = 1;
    } else {
      dartNo++;
    }
  }

  let winnerIds: string[] = [];
  if (finished) {
    const fin = ids.filter((p) => idx[p] >= targets.length);
    const best = Math.min(...fin.map((p) => darts[p]));
    winnerIds = fin.filter((p) => darts[p] === best);
  }
  const target: Record<string, number | null> = {};
  for (const id of ids) target[id] = idx[id] >= targets.length ? null : targets[idx[id]];
  // a turn counts once its first dart is thrown
  const turns: Record<string, number> = {};
  for (const id of ids) turns[id] = turnsDone[id] + (!finished && id === ids[cur] && dartNo > 1 ? 1 : 0);

  return {
    view: {
      currentPlayerId: ids[cur],
      dartNo: dartNo as 1 | 2 | 3,
      target,
      dartsUsed: darts,
      turns,
      finished,
      winnerIds,
    },
    turn: turnsDone[ids[cur]] + 1,
  };
}

export function deriveAtc(g: AtcGame): AtcView {
  return replay(g).view;
}

/** Records a dart for the current player. No-op once the game is finished. */
export function addAtcDart(g: AtcGame, hit: boolean): AtcGame {
  const { view, turn } = replay(g);
  if (view.finished) return g;
  const target = view.target[view.currentPlayerId];
  if (target === null) return g;
  const t: AtcThrow = {
    playerId: view.currentPlayerId,
    turn,
    dartNo: view.dartNo,
    target,
    hit,
  };
  return { ...g, throws: [...g.throws, t] };
}

export function undoAtc(g: AtcGame): AtcGame {
  if (g.throws.length === 0) return g;
  return { ...g, throws: g.throws.slice(0, -1) };
}
