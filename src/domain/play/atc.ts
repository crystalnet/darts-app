import { atcTargetLabel, count, percent } from '../format';
import { deriveAtc } from '../atc';
import type { AtcGame, AtcThrow } from '../atc';
import { atcRing } from '../game';
import { atcPlayerDetail } from '../playerDetail';
import { atcRulesSummary } from '../rules';
import type { Aim, BoardMark, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { throwOrder, turnState } from './turns';

export const atcTurnKey = (t: AtcThrow) => `${t.playerId}:${t.turn}`;
const dartText = (t: AtcThrow) => (t.hit ? 'Hit' : 'Miss');
const hitsText = (turn: AtcThrow[]) => count(turn.filter((t) => t.hit).length, 'hit');
const aimOf = (target: number | null): Aim => ({
  value: atcTargetLabel(target),
  label: 'Target',
  size: target === null || target === 25 ? 'display' : 'huge',
});

export function atcToPlayModel(g: AtcGame, nameOf: NameOf): PlayModel {
  const view = deriveAtc(g);
  const ref = (id: string): PlayerRef => ({ id, name: nameOf(id) });
  const formOf = (id: string): Form => ({ label: 'Hit rate', value: percent(atcPlayerDetail(g, id).hitRate) });
  // Standing: the target, or the darts it took once the player has finished.
  const valueOf = (id: string): string =>
    view.target[id] === null ? count(view.dartsUsed[id], 'dart') : atcTargetLabel(view.target[id]);

  // Only ever called with a player's latest turn; if they have no target left it completed the last one
  // (finished players never throw again).
  const turnTextOf = (turn: AtcThrow[]): TurnText =>
    view.target[turn[0].playerId] === null
      ? { text: 'Finished', kind: 'success' }
      : { text: hitsText(turn), kind: 'normal' };
  // The turn is over after 3 darts or when the last target fell; otherwise the last group is still open.
  const ts = turnState(g.throws, atcTurnKey, view, turnTextOf);
  const { open, lastTurnOf } = ts;
  const cur = view.currentPlayerId;
  const target = view.target[cur];

  // Aim at the ring that counts. The bull has no triple: any bull counts in triple mode.
  const ring = atcRing(g.settings);
  let board: BoardMark[] | null = null;
  if (!view.finished && target !== null) {
    const mark: BoardMark['ring'] = ring === 'double' ? 'D' : ring === 'triple' && target !== 25 ? 'T' : 'all';
    board = [{ n: target, ring: mark }];
  }

  // Once someone finished, everyone else gets a last turn; name the earliest finisher (fewest turns, then seating).
  let help: string | null = null;
  if (!view.finished) {
    const finishers = g.playerIds.filter((id) => view.target[id] === null);
    if (finishers.length > 0) {
      const first = finishers.reduce((best, id) => (view.turns[id] < view.turns[best] ? id : best));
      help = `${nameOf(first)} finished in ${view.dartsUsed[first]} darts. Final turn`;
    }
  }

  return {
    title: 'Around the Clock',
    subtitle: atcRulesSummary(g.settings),
    current: { ...ref(cur), value: valueOf(cur) },
    aim: aimOf(target),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map(dartText),
      next: ts.next,
      total: open.length ? hitsText(open) : null,
      roundDartsLeft: null,
    },
    lastTurn: lastTurnOf(cur),
    others: throwOrder(g.playerIds, cur, (id) => view.target[id] === null).map((id) => ({
      ...ref(id),
      value: valueOf(id),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: { board, help },
    pad: { kind: 'hitMiss' },
    // The view is already past the turn, so the player's target and standing are those after it.
    finishedTurn: ts.finishedTurn((turn, id) => ({
      player: { ...ref(id), value: valueOf(id) },
      aim: aimOf(view.target[id]),
      form: formOf(id),
      darts: turn.map(dartText),
    })),
    finished: view.finished,
  };
}
