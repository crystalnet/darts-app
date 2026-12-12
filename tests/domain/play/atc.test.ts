import { describe, expect, it } from 'vitest';
import { addAtcDart } from '../../../src/domain/atc';
import type { AtcGame } from '../../../src/domain/atc';
import type { AtcRing } from '../../../src/domain/types';
import { atcToPlayModel } from '../../../src/domain/play/atc';

function game(playerIds = ['a', 'b'], ring?: AtcRing, bullFinish = true): AtcGame {
  return {
    id: 'g1',
    settings: { bullFinish, ...(ring ? { ring } : {}) },
    playerIds,
    throws: [],
    startedAt: '2026-01-01T00:00:00Z',
  } as AtcGame;
}
/** 'h' = hit, 'm' = miss, one letter per dart. */
const play = (g: AtcGame, darts: string) => [...darts].reduce((acc, c) => addAtcDart(acc, c === 'h'), g);
const nameOf = (id: string) => id.toUpperCase();
const model = (g: AtcGame) => atcToPlayModel(g, nameOf);

// a hits 18 targets in 6 turns, then 19 on dart 1 of turn 7 (missing twice) and 20 on dart 1 of turn 8:
// a finishes on the first dart of a turn (no bull). b misses every dart.
const ROUND_B = 'mmm';
function aFinishesOnDartOne(): AtcGame {
  let g = game(['a', 'b'], undefined, false);
  for (let i = 0; i < 6; i++) g = play(g, 'hhh' + ROUND_B);
  g = play(g, 'hmm' + ROUND_B);
  return play(g, 'h');
}

describe('atcToPlayModel', () => {
  it('fresh 2-player game, any ring', () => {
    const m = model(game());
    expect(m.aim).toEqual({ value: '1', label: 'Target', size: 'huge' });
    expect(m.aimSlot.board).toEqual([{ n: 1, ring: 'all' }]);
    expect(m.pad).toEqual({ kind: 'hitMiss' });
    expect(m.form).toEqual({ label: 'Hit rate', value: '–' });
    expect(m.title).toBe('Around the Clock');
    expect(m.subtitle).toBe('1 to 20, bull');
    expect(m.current).toEqual({ id: 'a', name: 'A', value: '1' });
    expect(m.reference).toBeNull();
    expect(m.turn).toEqual({ darts: [], next: 0, total: null, roundDartsLeft: null });
    expect(m.finishedTurn).toBeNull();
    expect(m.lastTurn).toBeNull();
    expect(m.others).toEqual([{ id: 'b', name: 'B', value: '1', lastTurn: null }]);
    expect(m.aimSlot.help).toBeNull();
  });

  it('ring double aims at the double', () => {
    expect(model(game(['a', 'b'], 'double')).aimSlot.board).toEqual([{ n: 1, ring: 'D' }]);
  });

  it('ring triple aims at the triple, but the bull has no triple', () => {
    expect(model(game(['a', 'b'], 'triple')).aimSlot.board).toEqual([{ n: 1, ring: 'T' }]);
    // a hits 1-20 (b misses), then a is on the bull
    let g = game(['a', 'b'], 'triple');
    for (let i = 0; i < 6; i++) g = play(g, 'hhh' + ROUND_B);
    g = play(g, 'hhm' + ROUND_B); // 19 and 20
    const bull = model(g);
    expect(bull.aim).toEqual({ value: 'Bull', label: 'Target', size: 'display' });
    expect(bull.aimSlot.board).toEqual([{ n: 25, ring: 'all' }]);
  });

  it('shows hits and misses of the open turn with a running total', () => {
    const m = model(play(game(), 'hm'));
    expect(m.turn).toEqual({ darts: ['Hit', 'Miss'], next: 2, total: '1 hit', roundDartsLeft: null });
    expect(m.aim.value).toBe('2');
    expect(m.form).toEqual({ label: 'Hit rate', value: '50%' });
    expect(model(play(game(), 'm')).turn.total).toBe('0 hits');
  });

  it('after hit, hit, miss the turn is a normal 2 hits', () => {
    const m = model(play(game(), 'hhm'));
    expect(m.finishedTurn).toMatchObject({
      key: 'a:1',
      player: { id: 'a', name: 'A', value: '3' },
      darts: ['Hit', 'Hit', 'Miss'],
      total: { text: '2 hits', kind: 'normal' },
      aim: { value: '3', label: 'Target', size: 'huge' },
      form: { label: 'Hit rate', value: '67%' },
    });
    expect(m.current).toEqual({ id: 'b', name: 'B', value: '1' });
    expect(m.turn.darts).toEqual([]);
    expect(m.others[0]).toMatchObject({ id: 'a', value: '3', lastTurn: { text: '2 hits', kind: 'normal' } });
    expect(m.lastTurn).toBeNull();
  });

  it('keeps a player own last turn once the turn is no longer the latest', () => {
    const m = model(play(game(), 'hmm' + 'mm'));
    // a: 1 hit; b: 0 hits and is mid-turn; a is not up yet
    expect(m.current.id).toBe('b');
    expect(m.others[0].lastTurn).toEqual({ text: '1 hit', kind: 'normal' });
    const next = model(play(game(), 'hmmmmm'));
    expect(next.current.id).toBe('a');
    expect(next.lastTurn).toEqual({ text: '1 hit', kind: 'normal' });
    expect(next.others[0].lastTurn).toEqual({ text: '0 hits', kind: 'normal' });
  });

  it('a player finishing on dart 1 of a turn ends the turn as Finished', () => {
    const m = model(aFinishesOnDartOne());
    expect(m.finishedTurn?.darts).toEqual(['Hit']);
    expect(m.finishedTurn?.total).toEqual({ text: 'Finished', kind: 'success' });
    expect(m.finishedTurn?.aim).toEqual({ value: 'Finished', label: 'Target', size: 'display' });
    expect(m.finishedTurn?.player.value).toBe('22 darts');
    expect(m.current.id).toBe('b');
    expect(m.turn.darts).toEqual([]);
    expect(m.finished).toBe(false);
    expect(m.aimSlot.help).toBe('A finished in 22 darts. Final turn');
    expect(m.others).toEqual([
      { id: 'a', name: 'A', value: '22 darts', lastTurn: { text: 'Finished', kind: 'success' } },
    ]);
  });

  it('puts a finished player last in the others, never first', () => {
    // a finishes first (no bull); b and c miss everything
    let g = game(['a', 'b', 'c'], undefined, false);
    for (let i = 0; i < 6; i++) g = play(g, 'hhh' + ROUND_B + ROUND_B);
    g = play(g, 'hh'); // a hits 19, 20 -> finishes on dart 2
    const m = model(g);
    expect(m.current.id).toBe('b');
    expect(m.aimSlot.help).toBe('A finished in 20 darts. Final turn');
    // seating order after b is c, a: a stays last; for c the order would be a, b -> b, a
    expect(m.others.map((o) => o.id)).toEqual(['c', 'a']);
    const c = model(play(g, 'mmm'));
    expect(c.current.id).toBe('c');
    expect(c.others.map((o) => o.id)).toEqual(['b', 'a']);
    expect(c.others[1].value).toBe('20 darts');
  });

  it('is finished once everyone had as many turns as the finisher', () => {
    let g = game(['a', 'b', 'c'], undefined, false);
    for (let i = 0; i < 6; i++) g = play(g, 'hhh' + ROUND_B + ROUND_B);
    g = play(g, 'hh');
    const m = model(play(g, 'mmm' + 'mmm'));
    // everyone has now had the finisher's number of turns
    expect(m.finished).toBe(true);
    expect(m.aimSlot.help).toBeNull();
    expect(m.turn.next).toBeNull();
    expect(m.aimSlot.board).toBeNull();
  });

  it('solo game never shows the final-turn help and finishes straight away', () => {
    let g = game(['a'], undefined, false);
    for (let i = 0; i < 6; i++) g = play(g, 'hhh');
    const m = model(play(g, 'hh'));
    expect(m.finished).toBe(true);
    expect(m.aimSlot.help).toBeNull();
    expect(m.others).toEqual([]);
    expect(m.finishedTurn?.total).toEqual({ text: 'Finished', kind: 'success' });
    expect(m.current.value).toBe('20 darts');
    expect(m.finishedTurn?.player.value).toBe('20 darts');
  });
});
