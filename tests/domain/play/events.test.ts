import { describe, expect, it } from 'vitest';
import { addX01Dart, undoX01 } from '../../../src/domain/x01';
import { add121Dart, derive121 } from '../../../src/domain/game121';
import type { G121Game } from '../../../src/domain/game121';
import { addAtcDart } from '../../../src/domain/atc';
import type { AtcGame } from '../../../src/domain/atc';
import { addShanghaiDart } from '../../../src/domain/shanghai';
import type { ShanghaiGame } from '../../../src/domain/shanghai';
import { addHalveItDart, deriveHalveIt, DEFAULT_HALVE_IT_TARGETS } from '../../../src/domain/halveIt';
import type { HalveItGame } from '../../../src/domain/halveIt';
import type { Dart, X01Game } from '../../../src/domain/types';
import { eventsFor, holdEvent, toPlayModel } from '../../../src/domain/play';
import type { GameEvent } from '../../../src/domain/play';
import type { CurrentGame } from '../../../src/storage/localGame';

const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const D = (n: number): Dart => ({ segment: n, multiplier: 2 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });
const MISS: Dart = { segment: 0, multiplier: 0 };
const nameOf = (id: string) => id.toUpperCase();
const at = '2026-01-01T00:00:00Z';

const x01 = (start: number, legsToWin = 1): X01Game => ({
  id: 'g', settings: { start, doubleOut: true, doubleIn: false, legsToWin }, playerIds: ['a', 'b'], throws: [], startedAt: at,
});
const cx = (game: X01Game): CurrentGame => ({ type: 'x01', game });
const playX = (g: X01Game, ...ds: Dart[]) => ds.reduce(addX01Dart, g);

const g121 = (): G121Game => ({
  id: 'g', settings: { start: 121, dartLimit: 9, roundsToWin: 3, soloRounds: 5 }, playerIds: ['a', 'b'], throws: [], startedAt: at,
});
const c121 = (game: G121Game): CurrentGame => ({ type: '121', game });
const play121 = (g: G121Game, ...ds: Dart[]) => ds.reduce(add121Dart, g);

describe('eventsFor', () => {
  it('returns [] for undo and for the same state', () => {
    const before = playX(x01(32), S(20));
    const after = playX(before, S(12)); // bust
    expect(eventsFor(cx(after), cx(before), nameOf)).toEqual([]);
    expect(eventsFor(cx(after), cx(undoX01(after)), nameOf)).toEqual([]);
    expect(eventsFor(cx(after), cx(after), nameOf)).toEqual([]);
  });

  describe('x01', () => {
    it('bust is a penalty', () => {
      const before = playX(x01(32), S(20));
      expect(eventsFor(cx(before), cx(playX(before, S(12))), nameOf)).toEqual([
        { kind: 'penalty', text: 'Bust', playerId: 'a', when: 'hold' },
      ]);
    });
    it('a leg won is a success plus a follow-up for the next starter', () => {
      const before = x01(40, 2);
      expect(eventsFor(cx(before), cx(playX(before, D(20))), nameOf)).toEqual([
        { kind: 'success', text: 'Leg won', playerId: 'a', when: 'hold' },
        { kind: 'info', text: 'B starts leg 2', playerId: 'b', when: 'after' },
      ]);
    });
    it('winning the game has no follow-up', () => {
      const before = x01(40);
      expect(eventsFor(cx(before), cx(playX(before, D(20))), nameOf)).toEqual([
        { kind: 'success', text: 'Leg won', playerId: 'a', when: 'hold' },
      ]);
    });
    it('an ordinary dart gives no events', () => {
      expect(eventsFor(cx(x01(501)), cx(playX(x01(501), T(20))), nameOf)).toEqual([]);
    });
  });

  describe('121', () => {
    const CHECKOUT = [T(20), T(19), D(2)];
    it('checkout is a success plus a follow-up', () => {
      const before = play121(g121(), CHECKOUT[0], CHECKOUT[1]);
      expect(eventsFor(c121(before), c121(play121(before, CHECKOUT[2])), nameOf)).toEqual([
        { kind: 'success', text: 'Checkout', playerId: 'a', when: 'hold' },
        { kind: 'info', text: 'B starts round 2', playerId: 'b', when: 'after' },
        { kind: 'highlight', text: 'One-turn checkout', level: 'advanced', playerId: 'a', when: 'hold' },
      ]);
    });
    it('a round ending on the dart limit is No checkout', () => {
      const before = play121(g121(), ...Array<Dart>(17).fill(MISS));
      expect(eventsFor(c121(before), c121(play121(before, MISS)), nameOf)).toEqual([
        { kind: 'info', text: 'No checkout', playerId: 'b', when: 'hold' },
        { kind: 'info', text: 'B starts round 2', playerId: 'b', when: 'after' },
      ]);
    });
    it('bust is a penalty', () => {
      const before = play121(g121(), T(20));
      expect(eventsFor(c121(before), c121(play121(before, T(20))), nameOf)).toEqual([
        { kind: 'penalty', text: 'Bust', playerId: 'a', when: 'hold' },
      ]);
    });
  });

  it('atc: completing is Finished', () => {
    const base: AtcGame = { id: 'g', settings: { bullFinish: false }, playerIds: ['a', 'b'], throws: [], startedAt: at } as AtcGame;
    const play = (g: AtcGame, s: string) => [...s].reduce((acc, c) => addAtcDart(acc, c === 'h'), g);
    const before = play(base, 'hhhmmm'.repeat(6) + 'h');
    expect(eventsFor({ type: 'atc', game: before }, { type: 'atc', game: play(before, 'h') }, nameOf)).toEqual([
      { kind: 'success', text: 'Finished', playerId: 'a', when: 'hold' },
    ]);
  });

  it('shanghai: S, D, T in a turn', () => {
    const base: ShanghaiGame = { id: 'g', settings: { rounds: 7 }, playerIds: ['a', 'b'], throws: [], startedAt: at };
    const before = addShanghaiDart(addShanghaiDart(base, 1), 2);
    expect(
      eventsFor({ type: 'shanghai', game: before }, { type: 'shanghai', game: addShanghaiDart(before, 3) }, nameOf),
    ).toEqual([
      { kind: 'success', text: 'Shanghai', playerId: 'a', when: 'hold' },
      { kind: 'highlight', text: '3 on target', level: 'beginner', playerId: 'a', when: 'hold' },
    ]);
  });

  it('halve-it: a turn without a hit halves', () => {
    const base: HalveItGame = { id: 'g', settings: { targets: DEFAULT_HALVE_IT_TARGETS }, playerIds: ['a', 'b'], throws: [], startedAt: at };
    const before = addHalveItDart(addHalveItDart(base, MISS), MISS);
    expect(
      eventsFor({ type: 'halveit', game: before }, { type: 'halveit', game: addHalveItDart(before, MISS) }, nameOf),
    ).toEqual([{ kind: 'penalty', text: 'Halved', playerId: 'a', when: 'hold' }]);
  });
});

describe('events on the final dart', () => {
  it('halve-it: a halving last turn of the last round', () => {
    const base: HalveItGame = { id: 'g', settings: { targets: [{ kind: 'number', n: 20 }] }, playerIds: ['a', 'b'], throws: [], startedAt: at };
    const before = Array<Dart>(5).fill(MISS).reduce(addHalveItDart, base);
    const afterGame = addHalveItDart(before, MISS);
    expect(deriveHalveIt(afterGame).finished).toBe(true);
    expect(eventsFor({ type: 'halveit', game: before }, { type: 'halveit', game: afterGame }, nameOf)).toEqual([
      { kind: 'penalty', text: 'Halved', playerId: 'b', when: 'hold' },
    ]);
  });

  it('121 multiplayer: the game-ending checkout has no follow-up', () => {
    const base = { ...g121(), settings: { ...g121().settings, roundsToWin: 1 } };
    const before = play121(base, T(20), T(19));
    const afterGame = play121(before, D(2));
    expect(derive121(afterGame).finished).toBe(true);
    expect(eventsFor(c121(before), c121(afterGame), nameOf)).toEqual([
      { kind: 'success', text: 'Checkout', playerId: 'a', when: 'hold' },
      { kind: 'highlight', text: 'One-turn checkout', level: 'advanced', playerId: 'a', when: 'hold' },
    ]);
  });

  it('121 solo: the final round ending on the dart limit has no follow-up', () => {
    const base: G121Game = { ...g121(), playerIds: ['a'], settings: { ...g121().settings, soloRounds: 1 } };
    const before = play121(base, ...Array<Dart>(8).fill(MISS));
    const afterGame = play121(before, MISS);
    expect(derive121(afterGame).finished).toBe(true);
    expect(eventsFor(c121(before), c121(afterGame), nameOf)).toEqual([
      { kind: 'info', text: 'No checkout', playerId: 'a', when: 'hold' },
    ]);
  });
});

describe('holdEvent', () => {
  const ev = (kind: GameEvent['kind'], text: string, when: GameEvent['when'] = 'hold'): GameEvent => ({
    kind, text, playerId: 'a', when,
  });
  it('prefers penalty > success > highlight > info among hold events', () => {
    expect(holdEvent([ev('info', 'i'), ev('highlight', 'h'), ev('success', 's'), ev('penalty', 'p')])?.text).toBe('p');
    expect(holdEvent([ev('info', 'i'), ev('highlight', 'h')])?.text).toBe('h');
    expect(holdEvent([ev('info', 'i')])?.text).toBe('i');
  });
  it('ignores after events', () => {
    expect(holdEvent([ev('success', 's', 'after')])).toBeNull();
  });
  it('merges a success and a highlight', () => {
    expect(holdEvent([ev('success', 'Leg won'), ev('highlight', 'Ton checkout')])).toMatchObject({
      kind: 'success', text: 'Leg won, Ton checkout',
    });
  });
  it('gives null for no events', () => {
    expect(holdEvent([])).toBeNull();
  });
});

describe('toPlayModel', () => {
  it('dispatches on type', () => {
    expect(toPlayModel(cx(x01(501)), nameOf).aim.label).toBe('Remaining');
    expect(toPlayModel(c121(g121()), nameOf).title).toContain('121');
    expect(toPlayModel({ type: 'shanghai', game: { id: 'g', settings: { rounds: 7 }, playerIds: ['a'], throws: [], startedAt: at } }, nameOf).aim.label).toBe('Target');
  });
});
