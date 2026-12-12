import { describe, expect, it } from 'vitest';
import { addHalveItDart, DEFAULT_HALVE_IT_TARGETS } from '../../../src/domain/halveIt';
import type { HalveItGame } from '../../../src/domain/halveIt';
import { halveItRulesSummary, halveItTitle } from '../../../src/domain/rules';
import type { Dart, Multiplier } from '../../../src/domain/types';
import { halveItToPlayModel } from '../../../src/domain/play/halveIt';

function game(playerIds = ['a', 'b'], targets = DEFAULT_HALVE_IT_TARGETS): HalveItGame {
  return { id: 'g1', settings: { targets }, playerIds, throws: [], startedAt: '2026-01-01T00:00:00Z' };
}
const MULT: Record<string, Multiplier> = { S: 1, D: 2, T: 3 };
/** Space-separated darts: S20, D16, T5, S25, D25 or M for a miss. */
const dart = (c: string): Dart => (c === 'M' ? { segment: 0, multiplier: 0 } : { segment: Number(c.slice(1)), multiplier: MULT[c[0]] });
const play = (g: HalveItGame, darts: string) =>
  darts.split(' ').reduce((acc, c) => addHalveItDart(acc, dart(c)), g);
const nameOf = (id: string) => id.toUpperCase();
const model = (g: HalveItGame) => halveItToPlayModel(g, nameOf);
const ALL_DOUBLES = [
  ...Array.from({ length: 20 }, (_, i) => ({ n: i + 1, ring: 'D' as const })),
  { n: 25, ring: 'D' as const },
];

describe('halveItToPlayModel', () => {
  it('fresh 2-player game, default targets', () => {
    const m = model(game());
    expect(m.aim).toEqual({ value: '20', label: 'Target', size: 'huge' });
    expect(m.pad).toEqual({ kind: 'full' });
    expect(m.title).toBe(halveItTitle(1));
    expect(m.subtitle).toBe(halveItRulesSummary(game().settings));
    expect(m.aimSlot.board).toEqual([{ n: 20, ring: 'all' }]);
    expect(m.aimSlot.help).toBeNull();
    expect(m.form).toEqual({ label: 'Hit rate', value: '–' });
    expect(m.current).toEqual({ id: 'a', name: 'A', value: '0' });
    expect(m.reference).toBeNull();
    expect(m.turn).toEqual({ darts: [], next: 0, total: null, roundDartsLeft: null });
    expect(m.finishedTurn).toBeNull();
    expect(m.lastTurn).toBeNull();
    expect(m.others).toEqual([{ id: 'b', name: 'B', value: '0', lastTurn: null }]);
    expect(m.finished).toBe(false);
  });

  it('round 3 aims at any double and marks every double', () => {
    const m = model(play(game(['a']), 'M M M M M M'));
    expect(m.aim).toEqual({ value: 'Any double', label: 'Target', size: 'display' });
    expect(m.aimSlot.board).toEqual(ALL_DOUBLES);
    expect(m.title).toBe(halveItTitle(3));
  });

  it('marks triples and the bull for those targets', () => {
    const g = game(['a'], [{ kind: 'triple' }, { kind: 'bull' }]);
    expect(model(g).aimSlot.board).toEqual(Array.from({ length: 20 }, (_, i) => ({ n: i + 1, ring: 'T' })));
    const bull = model(play(g, 'M M M'));
    expect(bull.aim).toEqual({ value: 'Bull', label: 'Target', size: 'display' });
    expect(bull.aimSlot.board).toEqual([{ n: 25, ring: 'all' }]);
  });

  it('is Safe once a dart hit the target, and totals the points so far', () => {
    const m = model(play(game(), 'S20'));
    expect(m.aimSlot.help).toBe('Safe');
    expect(m.turn).toEqual({ darts: ['20'], next: 1, total: '+20', roundDartsLeft: null });
    const miss = model(play(game(), 'M'));
    expect(miss.aimSlot.help).toBeNull();
    expect(miss.turn).toMatchObject({ darts: ['Miss'], total: '+0' });
    // a dart that is not on target adds nothing
    expect(model(play(game(), 'T5 D20')).turn.total).toBe('+40');
  });

  it('a turn with no hit is Halved, also in the strip', () => {
    // a scores 40 in round 1, b misses and halves 0; in round 2 a misses and halves 40 to 20
    const m = model(play(game(), 'D20 M M' + ' T5 S1 M'));
    expect(m.finishedTurn).toMatchObject({
      key: '1:b',
      player: { id: 'b', name: 'B', value: '0' },
      aim: { value: '20', label: 'Target', size: 'huge' },
      darts: ['T5', '1', 'Miss'],
      total: { text: 'Halved', kind: 'penalty' },
    });
    expect(m.lastTurn).toEqual({ text: '+40', kind: 'normal' });
    expect(m.current.value).toBe('40');
    expect(m.others).toEqual([{ id: 'b', name: 'B', value: '0', lastTurn: { text: 'Halved', kind: 'penalty' } }]);
    const r2 = model(play(game(), 'D20 M M' + ' T5 S1 M' + ' M M M'));
    expect(r2.others[0]).toEqual({ id: 'a', name: 'A', value: '20', lastTurn: { text: 'Halved', kind: 'penalty' } });
    expect(r2.finishedTurn?.total).toEqual({ text: 'Halved', kind: 'penalty' });
    expect(r2.finishedTurn?.key).toBe('2:a');
    expect(r2.finishedTurn?.player.value).toBe('20');
    expect(r2.title).toBe(halveItTitle(2));
  });

  it('a scoring turn gives its points', () => {
    const m = model(play(game(), 'D20 M M'));
    expect(m.finishedTurn?.total).toEqual({ text: '+40', kind: 'normal' });
    expect(m.finishedTurn?.darts).toEqual(['D20', 'Miss', 'Miss']);
    expect(m.others[0].lastTurn).toEqual({ text: '+40', kind: 'normal' });
    expect(m.others[0].value).toBe('40');
  });

  it('points at the final round before the first dart', () => {
    const targets = DEFAULT_HALVE_IT_TARGETS.slice(0, 2);
    const g = play(game(['a'], targets), 'M M M');
    expect(model(g).aimSlot.help).toBe('Final round');
    expect(model(play(g, 'M')).aimSlot.help).toBeNull();
  });

  it('hit rate is darts on target over darts thrown', () => {
    expect(model(play(game(), 'S20 M')).form).toEqual({ label: 'Hit rate', value: '50%' });
    expect(model(play(game(), 'S20 M M')).finishedTurn?.form).toEqual({ label: 'Hit rate', value: '33%' });
  });

  it('finishing the game keeps the final turn and clears the board', () => {
    const g = play(game(['a'], [{ kind: 'number', n: 20 }]), 'S20 M M');
    const m = model(g);
    expect(m.finished).toBe(true);
    expect(m.finishedTurn?.total).toEqual({ text: '+20', kind: 'normal' });
    expect(m.aimSlot.board).toBeNull();
    expect(m.aimSlot.help).toBeNull();
    expect(m.turn).toEqual({ darts: [], next: null, total: null, roundDartsLeft: null });
  });

  it('3 players: others in throwing order with their last turn', () => {
    // round 1: a S20 M M (+20), b M M M (Halved), c T20 M M (+60); round 2: a up
    const m = model(play(game(['a', 'b', 'c']), 'S20 M M' + ' M M M' + ' T20 M M'));
    expect(m.current.id).toBe('a');
    expect(m.lastTurn).toEqual({ text: '+20', kind: 'normal' });
    expect(m.others).toEqual([
      { id: 'b', name: 'B', value: '0', lastTurn: { text: 'Halved', kind: 'penalty' } },
      { id: 'c', name: 'C', value: '60', lastTurn: { text: '+60', kind: 'normal' } },
    ]);
    // b is up in round 2: order c, a
    const b = model(play(game(['a', 'b', 'c']), 'S20 M M' + ' M M M' + ' T20 M M' + ' M M M'));
    expect(b.current.id).toBe('b');
    expect(b.others.map((o) => o.id)).toEqual(['c', 'a']);
    expect(b.lastTurn).toEqual({ text: 'Halved', kind: 'penalty' });
  });
});
