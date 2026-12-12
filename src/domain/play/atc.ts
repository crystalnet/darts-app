import { atcTargetLabel, count, percent } from '../format';
import { deriveAtc } from '../atc';
import type { AtcGame, AtcThrow } from '../atc';
import { atcRing } from '../game';
import { atcPlayerDetail } from '../playerDetail';
import { atcRulesSummary } from '../rules';
import type { Aim, BoardMark, FinishedTurn, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { groupTurns, throwOrder } from './turns';

const turnKey = (t: AtcThrow) => `${t.playerId}:${t.turn}`;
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

  const turns = groupTurns(g.throws, turnKey);
  // The turn is over after 3 darts or when the last target fell; otherwise the last group is still open.
  const ended = g.throws.length > 0 && (view.finished || view.dartNo === 1);
  const completed = ended ? turns : turns.slice(0, -1);
  // Only ever called with a player's latest turn; if they have no target left it completed the last one
  // (finished players never throw again).
  const turnTextOf = (turn: AtcThrow[]): TurnText =>
    view.target[turn[0].playerId] === null
      ? { text: 'Finished', kind: 'success' }
      : { text: hitsText(turn), kind: 'normal' };
  const lastTurnOf = (id: string): TurnText | null => {
    const mine = completed.filter((t) => t[0].playerId === id);
    return mine.length ? turnTextOf(mine[mine.length - 1]) : null;
  };

  const cur = view.currentPlayerId;
  const target = view.target[cur];

  let finishedTurn: FinishedTurn | null = null;
  if (ended) {
    const turn = turns[turns.length - 1];
    const id = turn[0].playerId;
    finishedTurn = {
      key: turnKey(turn[0]),
      player: ref(id),
      aim: aimOf(view.target[id]),
      form: formOf(id),
      darts: turn.map(dartText),
      total: turnTextOf(turn),
    };
  }

  // Darts of the turn in progress (none once the turn ended).
  const open = ended ? [] : turns[turns.length - 1] ?? [];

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
    current: ref(cur),
    aim: aimOf(target),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map(dartText),
      next: view.finished ? null : ((view.dartNo - 1) as 0 | 1 | 2),
      total: open.length ? hitsText(open) : null,
      roundDartsLeft: null,
    },
    lastTurn: lastTurnOf(cur),
    others: throwOrder(g.playerIds, cur, (id) => view.target[id] === null).map((id) => ({
      ...ref(id),
      value: atcTargetLabel(view.target[id]),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: { board, help },
    pad: { kind: 'hitMiss' },
    finishedTurn,
    finished: view.finished,
  };
}
