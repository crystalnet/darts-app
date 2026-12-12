import { describe, expect, it } from 'vitest';
import { addShanghaiDart } from '../../../src/domain/shanghai';
import type { ShanghaiGame } from '../../../src/domain/shanghai';
import type { Multiplier } from '../../../src/domain/types';
import { shanghaiToPlayModel } from '../../../src/domain/play/shanghai';

function game(playerIds = ['a', 'b'], rounds: 7 | 20 = 7): ShanghaiGame {
  return { id: 'g1', settings: { rounds }, playerIds, throws: [], startedAt: '2026-01-01T00:00:00Z' };
}
const MULT: Record<string, Multiplier> = { M: 0, S: 1, D: 2, T: 3 };
/** One letter per dart: M = miss, S, D, T. */
const play = (g: ShanghaiGame, darts: string) => [...darts].reduce((acc, c) => addShanghaiDart(acc, MULT[c]), g);
const nameOf = (id: string) => id.toUpperCase();
const model = (g: ShanghaiGame) => shanghaiToPlayModel(g, nameOf);

describe('shanghaiToPlayModel', () => {
  it('fresh 2-player game, 7 rounds', () => {
    const m = model(game());
    expect(m.aim).toEqual({ value: '1', label: 'Target', size: 'huge' });
    expect(m.pad).toEqual({ kind: 'numberRings', number: 1 });
    expect(m.aimSlot.board).toEqual([{ n: 1, ring: 'all' }]);
    expect(m.aimSlot.help).toBeNull();
    expect(m.title).toBe('Shanghai · Round 1');
    expect(m.form).toEqual({ label: 'Hit rate', value: '–' });
    expect(m.current).toEqual({ id: 'a', name: 'A', value: '0' });
    expect(m.reference).toBeNull();
    expect(m.turn).toEqual({ darts: [], next: 0, total: null, roundDartsLeft: null });
    expect(m.finishedTurn).toBeNull();
    expect(m.lastTurn).toBeNull();
    expect(m.others).toEqual([{ id: 'b', name: 'B', value: '0', lastTurn: null }]);
    expect(m.finished).toBe(false);
  });

  it('labels the darts, totals the turn and names the missing letter', () => {
    const m = model(play(game(), 'ST'));
    expect(m.turn).toEqual({ darts: ['S', 'T'], next: 2, total: '4', roundDartsLeft: null });
    expect(m.aimSlot.help).toBe('For a Shanghai: D');
    expect(model(play(game(), 'M')).turn.darts).toEqual(['Miss']);
    expect(model(play(game(), 'M')).turn.total).toBe('0');
    expect(model(play(game(), 'D')).turn.darts).toEqual(['D']);
  });

  it('shows no help when a Shanghai is no longer possible', () => {
    // 3 missing letters but only 2 darts left after a Miss
    expect(model(play(game(), 'M')).aimSlot.help).toBeNull();
    // S, S: D and T missing, 1 dart left
    expect(model(play(game(), 'SS')).aimSlot.help).toBeNull();
    // S: D, T missing and 2 darts left
    expect(model(play(game(), 'S')).aimSlot.help).toBe('For a Shanghai: D, T');
  });

  it('points at the final round before the first dart', () => {
    let g = game(['a'], 7);
    for (let i = 0; i < 6; i++) g = play(g, 'MMM');
    expect(model(g).aimSlot.help).toBe('Final round');
    expect(model(g).title).toBe('Shanghai · Round 7');
    expect(model(g).aim.value).toBe('7');
    // once a dart is thrown the Shanghai hint takes over, or nothing
    expect(model(play(g, 'M')).aimSlot.help).toBeNull();
    expect(model(play(g, 'S')).aimSlot.help).toBe('For a Shanghai: D, T');
  });

  it('hit rate is darts with a hit over darts thrown', () => {
    const m = model(play(game(), 'SMM'));
    // a's turn is over: b is up, a's rate is 1/3
    expect(m.finishedTurn?.form).toEqual({ label: 'Hit rate', value: '33%' });
    expect(model(play(game(), 'SM')).form).toEqual({ label: 'Hit rate', value: '50%' });
  });

  it('a normal finished turn totals round times multipliers', () => {
    // a: round 1, S T M = 4; b is up in round 1
    const m = model(play(game(), 'STM'));
    expect(m.finishedTurn).toMatchObject({
      key: '1:a',
      player: { id: 'a', name: 'A', value: '4' },
      aim: { value: '1', label: 'Target', size: 'huge' },
      darts: ['S', 'T', 'Miss'],
      total: { text: '4', kind: 'normal' },
    });
    expect(m.current).toEqual({ id: 'b', name: 'B', value: '0' });
    expect(m.turn.darts).toEqual([]);
    expect(m.others).toEqual([{ id: 'a', name: 'A', value: '4', lastTurn: { text: '4', kind: 'normal' } }]);
    // round 2 turn multiplies by the round
    const r2 = model(play(game(['a']), 'MMMDMM'));
    expect(r2.finishedTurn?.total).toEqual({ text: '4', kind: 'normal' });
    expect(r2.finishedTurn?.key).toBe('2:a');
  });

  it('a Shanghai turn finishes the game', () => {
    const m = model(play(game(), 'STD'));
    expect(m.finished).toBe(true);
    expect(m.finishedTurn).toMatchObject({
      darts: ['S', 'T', 'D'],
      total: { text: 'Shanghai', kind: 'success' },
    });
    expect(m.turn.next).toBeNull();
    expect(m.aimSlot.board).toBeNull();
    expect(m.aimSlot.help).toBeNull();
    expect(m.turn.darts).toEqual([]);
  });

  it('ends the game after the last round and keeps the final turn', () => {
    let g = game(['a'], 7);
    for (let i = 0; i < 6; i++) g = play(g, 'MMM');
    const m = model(play(g, 'SSS'));
    expect(m.finished).toBe(true);
    expect(m.finishedTurn?.total).toEqual({ text: '21', kind: 'normal' });
  });

  it('3 players: others in throwing order with their last turn', () => {
    // round 1: a S M M (1), b T M M (3), c M M M (0); round 2: a up
    const m = model(play(game(['a', 'b', 'c']), 'SMM' + 'TMM' + 'MMM'));
    expect(m.current.id).toBe('a');
    expect(m.title).toBe('Shanghai · Round 2');
    expect(m.lastTurn).toEqual({ text: '1', kind: 'normal' });
    expect(m.others).toEqual([
      { id: 'b', name: 'B', value: '3', lastTurn: { text: '3', kind: 'normal' } },
      { id: 'c', name: 'C', value: '0', lastTurn: { text: '0', kind: 'normal' } },
    ]);
    // b is up in round 2: order c, a
    const b = model(play(game(['a', 'b', 'c']), 'SMM' + 'TMM' + 'MMM' + 'MMM'));
    expect(b.current.id).toBe('b');
    expect(b.others.map((o) => o.id)).toEqual(['c', 'a']);
    expect(b.lastTurn).toEqual({ text: '3', kind: 'normal' });
  });
});
