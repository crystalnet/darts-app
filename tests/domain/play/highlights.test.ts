import { describe, expect, it } from 'vitest';
import { addX01Dart } from '../../../src/domain/x01';
import { add121Dart } from '../../../src/domain/game121';
import type { G121Game } from '../../../src/domain/game121';
import { addAtcDart } from '../../../src/domain/atc';
import type { AtcGame } from '../../../src/domain/atc';
import { addShanghaiDart } from '../../../src/domain/shanghai';
import type { ShanghaiGame } from '../../../src/domain/shanghai';
import { addHalveItDart } from '../../../src/domain/halveIt';
import type { HalveItGame, HalveItTarget } from '../../../src/domain/halveIt';
import type { AtcRing, Dart, X01Game } from '../../../src/domain/types';
import { eventsFor, holdEvent } from '../../../src/domain/play';
import { highlightFor } from '../../../src/domain/play/highlights';
import type { CurrentGame } from '../../../src/storage/localGame';

const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const D = (n: number): Dart => ({ segment: n, multiplier: 2 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });
const MISS: Dart = { segment: 0, multiplier: 0 };
const at = '2026-01-01T00:00:00Z';
const nameOf = (id: string) => id.toUpperCase();
const hl = (text: string, level: 'beginner' | 'advanced', playerId = 'a') => ({
  kind: 'highlight', text, playerId, level, when: 'hold',
});

/** highlight caused by the last of `darts`, the rest being played first */
function run<G>(game: G, add: (g: G, d: Dart) => G, wrap: (g: G) => CurrentGame, darts: Dart[]) {
  const before = darts.slice(0, -1).reduce(add, game);
  const after = add(before, darts[darts.length - 1]);
  return { before: wrap(before), after: wrap(after) };
}

describe('x01 highlights', () => {
  const game = (start: number): X01Game => ({
    id: 'g', settings: { start, doubleOut: true, doubleIn: false, legsToWin: 1 }, playerIds: ['a', 'b'], throws: [], startedAt: at,
  });
  const hx = (start: number, ...darts: Dart[]) => {
    const r = run(game(start), addX01Dart, (g) => ({ type: 'x01', game: g }), darts);
    return highlightFor(r.before, r.after);
  };
  it('100 and 139 are Ton (beginner)', () => {
    expect(hx(501, T(20), S(20), S(20))).toMatchObject(hl('Ton', 'beginner'));
    expect(hx(501, T(20), T(20), S(19))).toMatchObject(hl('Ton', 'beginner'));
  });
  it('140 is Ton 40 and 180 is 180 (advanced)', () => {
    expect(hx(501, T(20), T(20), S(20))).toMatchObject(hl('Ton 40', 'advanced'));
    expect(hx(501, T(20), T(20), T(20))).toMatchObject(hl('180', 'advanced'));
  });
  it('a 100+ checkout is Ton checkout', () => {
    expect(hx(170, T(20), T(20), D(25))).toMatchObject(hl('Ton checkout', 'advanced'));
  });
  it('a checkout under 100 is no highlight', () => {
    expect(hx(40, D(20))).toBeNull();
  });
  it('99 is nothing, a bust turn never counts', () => {
    expect(hx(501, T(20), S(19), S(20))).toBeNull();
    expect(hx(121, T(20), T(20))).toBeNull();
  });
  it('is null before the turn is over', () => {
    expect(hx(501, T(20), T(20))).toBeNull();
  });
});

describe('121 highlights', () => {
  const game = (): G121Game => ({
    id: 'g', settings: { start: 121, dartLimit: 9, roundsToWin: 3, soloRounds: 5 }, playerIds: ['a', 'b'], throws: [], startedAt: at,
  });
  const CHECKOUT = [T(20), T(19), D(2)];
  const h121 = (...darts: Dart[]) => {
    const r = run(game(), add121Dart, (g) => ({ type: '121', game: g }), darts);
    return highlightFor(r.before, r.after);
  };
  const miss3 = [MISS, MISS, MISS];
  it('checkout on the first turn is One-turn checkout', () => {
    expect(h121(...CHECKOUT)).toMatchObject(hl('One-turn checkout', 'advanced'));
  });
  it('checkout on the second turn is Quick checkout', () => {
    expect(h121(...miss3, ...miss3, ...CHECKOUT)).toMatchObject(hl('Quick checkout', 'beginner'));
  });
  it('checkout on the third turn is nothing', () => {
    expect(h121(...miss3, ...miss3, ...miss3, ...miss3, ...CHECKOUT)).toBeNull();
  });
  it('a turn that does not check out is nothing', () => {
    expect(h121(...miss3)).toBeNull();
  });
});

describe('atc highlights', () => {
  const game = (ring?: AtcRing): AtcGame => ({
    id: 'g', settings: { bullFinish: false, ...(ring ? { ring } : {}) }, playerIds: ['a', 'b'], throws: [], startedAt: at,
  });
  const run3 = (g: AtcGame, hits: boolean[]) => {
    const before = hits.slice(0, -1).reduce(addAtcDart, g);
    return highlightFor({ type: 'atc', game: before }, { type: 'atc', game: addAtcDart(before, hits[hits.length - 1]) });
  };
  it('3 hits is 3 in a row, beginner for any ring', () => {
    expect(run3(game(), [true, true, true])).toMatchObject(hl('3 in a row', 'beginner'));
  });
  it('advanced for the double and triple rings', () => {
    expect(run3(game('double'), [true, true, true])).toMatchObject(hl('3 in a row', 'advanced'));
    expect(run3(game('triple'), [true, true, true])).toMatchObject(hl('3 in a row', 'advanced'));
  });
  it('2 hits and a miss is nothing', () => {
    expect(run3(game(), [true, true, false])).toBeNull();
  });
  it('a finishing turn of fewer than 3 darts is nothing', () => {
    const play = (acc: AtcGame, s: string) => [...s].reduce((x, c) => addAtcDart(x, c === 'h'), acc);
    const done = play(game(), 'hhhmmm'.repeat(6) + 'h');
    expect(run3(done, [true])).toBeNull();
  });
});

describe('shanghai highlights', () => {
  const game = (): ShanghaiGame => ({ id: 'g', settings: { rounds: 7 }, playerIds: ['a', 'b'], throws: [], startedAt: at });
  const hs = (...ms: (0 | 1 | 2 | 3)[]) => {
    const before = ms.slice(0, -1).reduce(addShanghaiDart, game());
    return highlightFor({ type: 'shanghai', game: before }, { type: 'shanghai', game: addShanghaiDart(before, ms[ms.length - 1]) });
  };
  it('3 darts on the number is 3 on target', () => {
    expect(hs(1, 1, 1)).toMatchObject(hl('3 on target', 'beginner'));
  });
  it('a miss in the turn is nothing', () => {
    expect(hs(1, 0, 1)).toBeNull();
  });
  it('a Shanghai is nothing: the success already says it', () => {
    expect(hs(1, 2, 3)).toBeNull();
  });
});

describe('halve-it highlights', () => {
  const game = (target: HalveItTarget): HalveItGame => ({
    id: 'g', settings: { targets: [target] }, playerIds: ['a', 'b'], throws: [], startedAt: at,
  });
  const hh = (target: HalveItTarget, ...darts: Dart[]) => {
    const r = run(game(target), addHalveItDart, (g) => ({ type: 'halveit', game: g }), darts);
    return highlightFor(r.before, r.after);
  };
  it('3 on a number is beginner', () => {
    expect(hh({ kind: 'number', n: 20 }, S(20), T(20), D(20))).toMatchObject(hl('3 on target', 'beginner'));
  });
  it('3 on a double, triple or bull is advanced', () => {
    expect(hh({ kind: 'double' }, D(1), D(2), D(3))).toMatchObject(hl('3 on target', 'advanced'));
    expect(hh({ kind: 'triple' }, T(1), T(2), T(3))).toMatchObject(hl('3 on target', 'advanced'));
    expect(hh({ kind: 'bull' }, S(25), D(25), S(25))).toMatchObject(hl('3 on target', 'advanced'));
  });
  it('2 of 3 is nothing', () => {
    expect(hh({ kind: 'number', n: 20 }, S(20), MISS, S(20))).toBeNull();
  });
});

describe('eventsFor integration', () => {
  it('a 100+ checkout winning a leg joins as Leg won, Ton checkout', () => {
    const base: X01Game = {
      id: 'g', settings: { start: 170, doubleOut: true, doubleIn: false, legsToWin: 1 }, playerIds: ['a', 'b'], throws: [], startedAt: at,
    };
    const before = [T(20), T(20)].reduce(addX01Dart, base);
    const events = eventsFor({ type: 'x01', game: before }, { type: 'x01', game: addX01Dart(before, D(25)) }, nameOf);
    expect(events.map((e) => e.text)).toEqual(['Leg won', 'Ton checkout']);
    expect(holdEvent(events)?.text).toBe('Leg won, Ton checkout');
  });
});
