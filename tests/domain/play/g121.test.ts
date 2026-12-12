import { describe, expect, it } from 'vitest';
import { add121Dart } from '../../../src/domain/game121';
import type { DartLimit, G121Game } from '../../../src/domain/game121';
import { g121ToPlayModel } from '../../../src/domain/play/g121';
import type { Dart } from '../../../src/domain/types';

const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });
const D = (n: number): Dart => ({ segment: n, multiplier: 2 });
const MISS: Dart = { segment: 0, multiplier: 0 };

function game(playerIds = ['a', 'b'], dartLimit: DartLimit = 9, soloRounds = 5): G121Game {
  return {
    id: 'g1',
    settings: { start: 121, dartLimit, roundsToWin: 3, soloRounds },
    playerIds,
    throws: [],
    startedAt: '2026-01-01T00:00:00Z',
  };
}
const play = (g: G121Game, ...ds: Dart[]) => ds.reduce(add121Dart, g);
const nameOf = (id: string) => id.toUpperCase();
const model = (g: G121Game) => g121ToPlayModel(g, nameOf);
const CHECKOUT = [T(20), T(19), D(2)]; // 121

describe('g121ToPlayModel', () => {
  it('fresh 2-player game with a 9-dart limit', () => {
    const m = model(game());
    expect(m.aim).toEqual({ value: '121', label: 'Remaining', size: 'huge' });
    expect(m.title).toBe('121 · Round 1 · Target 121');
    expect(m.subtitle).toBe('9 darts · Double out');
    expect(m.turn.roundDartsLeft).toBe(9);
    expect(m.form).toEqual({ label: 'Checkouts', value: '–' });
    expect(m.current).toEqual({ id: 'a', name: 'A', won: 0, value: '121' });
    expect(m.others[0].won).toBe(0);
    expect(m.pad).toEqual({ kind: 'full' });
    expect(m.finishedTurn).toBeNull();
    expect(m.aimSlot.board).toHaveLength(3); // 121 is a three-dart checkout
  });

  it('solo game moves the round into the subtitle', () => {
    const m = model(game(['a'], null));
    expect(m.title).toBe('121');
    expect(m.subtitle).toBe('Round 1 of 5 · Target 121 · No dart limit · Double out');
    const next = model(play(game(['a'], null), ...CHECKOUT));
    expect(next.title).toBe('121');
    expect(next.subtitle).toBe('Round 2 of 5 · Target 122 · No dart limit · Double out');
    expect(m.others).toEqual([]);
    expect(m.turn.roundDartsLeft).toBeNull();
    expect(m.current.won).toBeUndefined();
  });

  it('a checkout turn is a success and starts the next round', () => {
    const m = model(play(game(), ...CHECKOUT));
    expect(m.finishedTurn?.player).toEqual({ id: 'a', name: 'A', won: 1, value: '0' });
    expect(m.finishedTurn?.total).toEqual({ text: 'Checkout', kind: 'success' });
    expect(m.finishedTurn?.darts).toEqual(['T20', 'T19', 'D2']);
    expect(m.finishedTurn?.form).toEqual({ label: 'Checkouts', value: '1 of 1' });
    expect(m.title).toBe('121 · Round 2 · Target 122');
    expect(m.aim.value).toBe('122');
    expect(m.current).toEqual({ id: 'b', name: 'B', won: 0, value: '122' });
    expect(m.turn.darts).toEqual([]);
  });

  it("keeps a player's own last turn when the round ended on another player's checkout", () => {
    // round 1: a scores 45, b checks out; round 2 starts with b, who misses; a is up again
    const m = model(play(game(), S(15), S(15), S(15), ...CHECKOUT, MISS, MISS, MISS));
    expect(m.current.id).toBe('a');
    expect(m.lastTurn).toEqual({ text: '45', kind: 'normal' });
    expect(m.others[0].lastTurn).toEqual({ text: '0', kind: 'normal' });
    expect(m.form).toEqual({ label: 'Checkouts', value: '0 of 1' });
  });

  it('marks a bust and shows the score from the turn start', () => {
    const m = model(play(game(), T(20), T(20)));
    expect(m.finishedTurn?.total).toEqual({ text: 'Bust', kind: 'penalty' });
    expect(m.finishedTurn?.aim.value).toBe('121');
    expect(m.finishedTurn?.player.value).toBe('121');
    expect(m.others[0].lastTurn).toEqual({ text: 'Bust', kind: 'penalty' });
  });

  it('limits the checkout route to the darts left in the round', () => {
    // 7 darts used: a missed 3, then busted twice (2 darts each); a new turn starts at 121
    const g = play(game(['a'], 9), MISS, MISS, MISS, T(20), T(20), T(20), T(20));
    const m = model(g);
    expect(m.turn).toMatchObject({ darts: [], next: 0, roundDartsLeft: 2 });
    expect(m.aim.value).toBe('121');
    expect(m.aimSlot).toEqual({ board: null, help: null }); // 2 darts cannot check out 121
  });

  it('shortens a possible route to the darts left in the round', () => {
    // a leaves 100 with 3 darts, then busts twice (2 darts each): 2 darts left in the round, 3 in the turn
    const g = play(game(['a'], 9), S(20), S(1), MISS, T(20), T(20), T(20), T(20));
    const m = model(g);
    expect(m.turn).toMatchObject({ darts: [], next: 0, roundDartsLeft: 2 });
    expect(m.aim.value).toBe('100');
    expect(m.aimSlot).toEqual({
      board: [
        { n: 20, ring: 'T', tag: 1 },
        { n: 20, ring: 'D', tag: 2 },
      ],
      help: 'T20 D20',
    });
  });

  it('puts players without darts left in the round last in the strip', () => {
    // 9-dart limit: a throws 3 darts a turn, b busts after 2, c throws 3. After three turns each for a
    // (9, out of darts) and two for b and c, b's third turn (bust, 6 darts) leaves c up.
    const BUST = [T(20), T(20)];
    const g = play(game(['a', 'b', 'c']), MISS, MISS, MISS, ...BUST, MISS, MISS, MISS, MISS, MISS, MISS, ...BUST, MISS, MISS, MISS, MISS, MISS, MISS, ...BUST);
    const m = model(g);
    expect(m.current.id).toBe('c');
    // seating order after c is a, b; a has no darts left this round
    expect(m.others.map((o) => o.id)).toEqual(['b', 'a']);
  });

  it('lists the other players in seating order after the current one', () => {
    const m = model(play(game(['a', 'b', 'c']), S(20), S(20), S(20)));
    expect(m.current.id).toBe('b');
    expect(m.others.map((o) => o.id)).toEqual(['c', 'a']);
    expect(m.others[0].lastTurn).toBeNull();
    expect(m.others[1].lastTurn).toEqual({ text: '60', kind: 'normal' });
    expect(m.others[1].value).toBe('61');
    expect(m.current.value).toBe('121');
  });

  it('is finished with no next dart once someone wins', () => {
    const g = play(game(['a'], 9, 1), ...CHECKOUT);
    const m = model(g);
    expect(m.finished).toBe(true);
    expect(m.turn.next).toBeNull();
    expect(m.aimSlot).toEqual({ board: null, help: null });
    expect(m.finishedTurn?.total.text).toBe('Checkout');
  });
});
