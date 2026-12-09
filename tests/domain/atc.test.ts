import { describe, expect, it } from 'vitest';
import { addAtcDart, deriveAtc, undoAtc } from '../../src/domain/atc';
import type { AtcGame } from '../../src/domain/types';

const game = (playerIds: string[], bullFinish = false): AtcGame => ({
  id: 'g1',
  settings: { bullFinish },
  playerIds,
  throws: [],
  startedAt: '2026-01-01T00:00:00.000Z',
});

const throwAll = (g: AtcGame, hits: boolean[]) => hits.reduce((acc, h) => addAtcDart(acc, h), g);
const run = (n: number, hit: boolean) => Array<boolean>(n).fill(hit);

/** a hits every dart (finishes on dart 2 of turn 7), b misses every dart. Stops right after a finishes. */
const aFinishesRoundSeven = (): AtcGame => {
  let g = game(['a', 'b']);
  for (let t = 0; t < 6; t++) {
    g = throwAll(g, run(3, true));
    g = throwAll(g, run(3, false));
  }
  return throwAll(g, run(2, true));
};

describe('atc engine', () => {
  it('starts with first player on target 1', () => {
    const v = deriveAtc(game(['a', 'b']));
    expect(v.currentPlayerId).toBe('a');
    expect(v.dartNo).toBe(1);
    expect(v.target).toEqual({ a: 1, b: 1 });
    expect(v.finished).toBe(false);
  });

  it('solo: 20 hits finish after 20 darts', () => {
    const v = deriveAtc(throwAll(game(['a']), run(20, true)));
    expect(v.finished).toBe(true);
    expect(v.dartsUsed.a).toBe(20);
    expect(v.target.a).toBeNull();
    expect(v.winnerIds).toEqual(['a']);
  });

  it('miss keeps target, hit advances', () => {
    let g = addAtcDart(game(['a']), false);
    expect(deriveAtc(g).target.a).toBe(1);
    g = addAtcDart(g, true);
    expect(deriveAtc(g).target.a).toBe(2);
  });

  it('passes turn after 3 darts', () => {
    let g = throwAll(game(['a', 'b']), run(2, false));
    expect(deriveAtc(g)).toMatchObject({ currentPlayerId: 'a', dartNo: 3 });
    g = addAtcDart(g, false);
    expect(deriveAtc(g)).toMatchObject({ currentPlayerId: 'b', dartNo: 1 });
    g = throwAll(g, run(3, false));
    expect(deriveAtc(g)).toMatchObject({ currentPlayerId: 'a', dartNo: 1 });
    expect(g.throws[3]).toMatchObject({ playerId: 'b', turn: 1, dartNo: 1 });
  });

  it('player finishing mid-turn stops and the turn passes', () => {
    const g = aFinishesRoundSeven();
    const v = deriveAtc(g);
    expect(v.target.a).toBeNull();
    expect(v.finished).toBe(false);
    expect(v.currentPlayerId).toBe('b');
    expect(v.dartNo).toBe(1);
    expect(g.throws[g.throws.length - 1]).toMatchObject({ playerId: 'a', turn: 7, dartNo: 2 });
  });

  it('round completion: game ends only after the other player played the same round', () => {
    let g = aFinishesRoundSeven();
    g = throwAll(g, run(2, false));
    expect(deriveAtc(g).finished).toBe(false);
    g = addAtcDart(g, false);
    const v = deriveAtc(g);
    expect(v.finished).toBe(true);
    expect(v.winnerIds).toEqual(['a']);
    // finished game accepts no more darts
    expect(addAtcDart(g, true)).toBe(g);
  });

  it('finished player is skipped in later rounds', () => {
    // b would need to finish later than a, e.g. a finishes round 7 and b's round 7 is incomplete
    const g = throwAll(aFinishesRoundSeven(), [true]);
    expect(deriveAtc(g)).toMatchObject({ currentPlayerId: 'b', dartNo: 2 });
  });

  it('tie: both finish same round with equal darts', () => {
    let g = game(['a', 'b']);
    for (let t = 0; t < 7; t++) {
      const n = t < 6 ? 3 : 2;
      g = throwAll(g, run(n, true)); // a
      g = throwAll(g, run(n, true)); // b
    }
    const v = deriveAtc(g);
    expect(v.finished).toBe(true);
    expect(v.winnerIds).toEqual(['a', 'b']);
  });

  it('winner is the finisher with fewest darts', () => {
    let g = game(['a', 'b']);
    for (let t = 0; t < 6; t++) {
      g = throwAll(g, run(3, true));
      g = throwAll(g, t === 0 ? [false, true, true] : run(3, true));
    }
    g = throwAll(g, run(2, true)); // a done with 20 darts
    g = throwAll(g, run(3, true)); // b: 20 hits, 21 darts
    const v = deriveAtc(g);
    expect(v.finished).toBe(true);
    expect(v.dartsUsed).toEqual({ a: 20, b: 21 });
    expect(v.winnerIds).toEqual(['a']);
  });

  it('bullFinish adds target 25 after 20', () => {
    let g = throwAll(game(['a'], true), run(20, true));
    let v = deriveAtc(g);
    expect(v.finished).toBe(false);
    expect(v.target.a).toBe(25);
    g = addAtcDart(g, true);
    v = deriveAtc(g);
    expect(v.finished).toBe(true);
    expect(v.dartsUsed.a).toBe(21);
  });

  it('records target and hit on throws', () => {
    const g = throwAll(game(['a']), [true, false]);
    expect(g.throws[0]).toMatchObject({ target: 1, hit: true, turn: 1, dartNo: 1 });
    expect(g.throws[1]).toMatchObject({ target: 2, hit: false, turn: 1, dartNo: 2 });
  });

  it('undo restores target and player', () => {
    const g0 = throwAll(game(['a', 'b']), run(3, true));
    expect(deriveAtc(g0).currentPlayerId).toBe('b');
    const v = deriveAtc(undoAtc(g0));
    expect(v.currentPlayerId).toBe('a');
    expect(v.dartNo).toBe(3);
    expect(v.target.a).toBe(3);
  });

  it('undo on empty game is a no-op; undo reopens a finished game', () => {
    const empty = game(['a']);
    expect(undoAtc(empty)).toBe(empty);
    const u = undoAtc(throwAll(game(['a']), run(20, true)));
    expect(deriveAtc(u).finished).toBe(false);
    expect(deriveAtc(u).target.a).toBe(20);
  });
});

describe('ATC turns (sets) per player', () => {
  it('counts a turn once its first dart is thrown', () => {
    let g = game(['a', 'b']);
    expect(deriveAtc(g).turns).toEqual({ a: 0, b: 0 });
    g = throwAll(g, [false]);
    expect(deriveAtc(g).turns).toEqual({ a: 1, b: 0 });
    g = throwAll(g, [false, false]); // a's turn over, b is up but has not thrown
    expect(deriveAtc(g).turns).toEqual({ a: 1, b: 0 });
    g = throwAll(g, [true, true, true, false]);
    expect(deriveAtc(g).turns).toEqual({ a: 2, b: 1 });
  });
});
