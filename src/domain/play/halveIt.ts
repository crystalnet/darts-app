import { dartLabel } from '../darts';
import { percent } from '../format';
import { hitsTarget, deriveHalveIt, targetLabel } from '../halveIt';
import type { HalveItGame, HalveItTarget, HalveItThrow } from '../halveIt';
import { halveItRulesSummary, halveItTitle } from '../rules';
import type { Aim, BoardMark, FinishedTurn, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { groupTurns, throwOrder } from './turns';

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
const turnKey = (t: HalveItThrow) => `${t.round}:${t.playerId}`;
const dartText = (t: HalveItThrow) => dartLabel(t.dart);

/** The part of the board the round's target covers: one number, every double or triple, or the bull. */
function marksFor(t: HalveItTarget): BoardMark[] {
  switch (t.kind) {
    case 'number':
      return [{ n: t.n, ring: 'all' }];
    case 'bull':
      return [{ n: 25, ring: 'all' }];
    case 'double':
      return [...NUMBERS.map((n) => ({ n, ring: 'D' as const })), { n: 25, ring: 'D' as const }];
    case 'triple':
      return NUMBERS.map((n) => ({ n, ring: 'T' as const }));
  }
}

export function halveItToPlayModel(g: HalveItGame, nameOf: NameOf): PlayModel {
  const view = deriveHalveIt(g);
  const { targets } = g.settings;
  const ref = (id: string): PlayerRef => ({ id, name: nameOf(id) });
  const targetOf = (round: number) => targets[round - 1];
  const onTarget = (t: HalveItThrow) => hitsTarget(targetOf(t.round), t.dart);
  const aimOf = (target: HalveItTarget): Aim => ({
    value: targetLabel(target),
    label: 'Target',
    size: target.kind === 'number' ? 'huge' : 'display',
  });
  // Points a turn scored: only darts on the target count.
  const points = (turn: HalveItThrow[]) =>
    turn.filter(onTarget).reduce((s, t) => s + t.dart.segment * t.dart.multiplier, 0);
  // A completed turn with no dart on the target halves the total.
  const turnTextOf = (turn: HalveItThrow[]): TurnText =>
    turn.some(onTarget) ? { text: `+${points(turn)}`, kind: 'normal' } : { text: 'Halved', kind: 'penalty' };
  const formOf = (id: string): Form => {
    const mine = g.throws.filter((t) => t.playerId === id);
    return { label: 'Hit rate', value: percent(mine.length ? mine.filter(onTarget).length / mine.length : null) };
  };

  const turns = groupTurns(g.throws, turnKey);
  // The turn is over after 3 darts, or when the last round is complete; otherwise the last group is open.
  const ended = g.throws.length > 0 && (view.finished || view.dartNo === 1);
  const completed = ended ? turns : turns.slice(0, -1);
  const lastTurnOf = (id: string): TurnText | null => {
    const mine = completed.filter((t) => t[0].playerId === id);
    return mine.length ? turnTextOf(mine[mine.length - 1]) : null;
  };

  const cur = view.currentPlayerId;

  let finishedTurn: FinishedTurn | null = null;
  if (ended) {
    const turn = turns[turns.length - 1];
    finishedTurn = {
      key: turnKey(turn[0]),
      player: ref(turn[0].playerId),
      aim: aimOf(targetOf(turn[0].round)),
      form: formOf(turn[0].playerId),
      darts: turn.map(dartText),
      total: turnTextOf(turn),
    };
  }

  // Darts of the turn in progress (none once the turn ended).
  const open = ended ? [] : turns[turns.length - 1] ?? [];

  let help: string | null = null;
  if (!view.finished) {
    if (open.some(onTarget)) help = 'Safe';
    else if (open.length === 0 && view.round === targets.length) help = 'Final round';
  }

  return {
    title: halveItTitle(view.round),
    subtitle: halveItRulesSummary(g.settings),
    current: ref(cur),
    aim: aimOf(view.target),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map(dartText),
      next: view.finished ? null : ((view.dartNo - 1) as 0 | 1 | 2),
      total: open.length ? String(points(open)) : null,
      roundDartsLeft: null,
    },
    lastTurn: lastTurnOf(cur),
    others: throwOrder(g.playerIds, cur).map((id) => ({
      ...ref(id),
      value: String(view.totals[id]),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: { board: view.finished ? null : marksFor(view.target), help },
    pad: { kind: 'full' },
    finishedTurn,
    finished: view.finished,
  };
}
