import { beforeEach, describe, expect, it } from 'vitest';
import { clearCurrent, loadCurrent, saveCurrent, type CurrentGame } from '../../src/storage/localGame';
import type { X01Game } from '../../src/domain/types';

const game = {
  id: 'g1', playerIds: ['a', 'b'], startedAt: '2026-01-01T00:00:00.000Z',
  settings: { start: 501 },
  throws: [{ leg: 1, playerId: 'a', turn: 1, dartIndex: 0, segment: 20, multiplier: 3, score: 60, isBust: false }],
} as unknown as X01Game;

beforeEach(() => localStorage.clear());

describe('localGame', () => {
  it('roundtrips', () => {
    const c: CurrentGame = { type: 'x01', game };
    saveCurrent(c);
    expect(loadCurrent()).toEqual(c);
  });
  it('returns null when empty or corrupt', () => {
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('darts.current', '{oops');
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('darts.current', '{"foo":1}');
    expect(loadCurrent()).toBeNull();
  });
  it('clears', () => {
    saveCurrent({ type: 'x01', game });
    clearCurrent();
    expect(loadCurrent()).toBeNull();
  });
});

describe('loadCurrent rejects malformed games', () => {
  const ok = { id: 'n1', playerIds: ['a'], throws: [], startedAt: '2026-01-01T00:00:00.000Z' };
  const settings: Record<string, unknown> = {
    x01: { start: 501 },
    atc: { bullFinish: false },
    '121': { start: 121 },
    shanghai: { rounds: 7 },
    halveit: { targets: [{ kind: 'bull' }] },
  };
  const put = (type: string, game: unknown) => {
    localStorage.setItem('darts.current', JSON.stringify({ type, game }));
    return loadCurrent();
  };
  it.each(Object.keys(settings))('accepts a valid %s game', (t) => {
    expect(put(t, { ...ok, settings: settings[t] })).not.toBeNull();
  });
  it.each(Object.keys(settings))('rejects broken %s games', (t) => {
    const s = settings[t];
    expect(put(t, {})).toBeNull();
    expect(put(t, { ...ok, settings: s, throws: undefined })).toBeNull();
    expect(put(t, { ...ok, settings: s, playerIds: 'a' })).toBeNull();
    expect(put(t, { ...ok, settings: s, playerIds: [] })).toBeNull();
    expect(put(t, { ...ok, settings: s, id: 1 })).toBeNull();
    expect(put(t, { ...ok, settings: s, startedAt: 1 })).toBeNull();
    expect(put(t, { ...ok, settings: undefined })).toBeNull();
  });
  it('rejects type-specific settings problems', () => {
    expect(put('halveit', { ...ok, settings: {} })).toBeNull();
    expect(put('halveit', { ...ok, settings: { targets: [] } })).toBeNull();
    expect(put('121', { ...ok, settings: {} })).toBeNull();
    expect(put('x01', { ...ok, settings: {} })).toBeNull();
    expect(put('shanghai', { ...ok, settings: {} })).toBeNull();
  });
});

describe('localGame new types', () => {
  const base = { id: 'n1', playerIds: ['a'], throws: [], startedAt: '2026-01-01T00:00:00.000Z' };
  it.each([
    { type: '121', game: { ...base, settings: { start: 121, dartLimit: null, roundsToWin: 1, soloRounds: 5 } } },
    { type: 'shanghai', game: { ...base, settings: { rounds: 7 } } },
    { type: 'halveit', game: { ...base, settings: { targets: [{ kind: 'bull' }] } } },
  ] as CurrentGame[])('roundtrips $type', (c) => {
    saveCurrent(c);
    expect(loadCurrent()).toEqual(c);
  });
});
