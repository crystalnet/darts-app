import { dartLabel, dartScore } from '../darts';
import { percent } from '../format';
import { hitsTarget, deriveHalveIt, targetLabel } from '../halveIt';
import type { HalveItGame, HalveItTarget, HalveItThrow } from '../halveIt';
import { halveItRulesSummary, halveItTitle } from '../rules';
import type { Aim, BoardMark, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { throwOrder, turnState } from './turns';

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
export const halveItTurnKey = (t: HalveItThrow) => `${t.round}:${t.playerId}`;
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
  const points = (turn: HalveItThrow[]) => turn.filter(onTarget).reduce((s, t) => s + dartScore(t.dart), 0);
  // A completed turn with no dart on the target halves the total.
  const turnTextOf = (turn: HalveItThrow[]): TurnText =>
    turn.some(onTarget) ? { text: `+${points(turn)}`, kind: 'normal' } : { text: 'Halved', kind: 'penalty' };
  const formOf = (id: string): Form => {
    const mine = g.throws.filter((t) => t.playerId === id);
    return { label: 'Hit rate', value: percent(mine.length ? mine.filter(onTarget).length / mine.length : null) };
  };

  // The turn is over after 3 darts, or when the last round is complete; otherwise the last group is open.
  const ts = turnState(g.throws, halveItTurnKey, view, turnTextOf);
  const { open, lastTurnOf } = ts;
  const cur = view.currentPlayerId;

  let help: string | null = null;
  if (!view.finished) {
    if (open.some(onTarget)) help = 'Safe';
    else if (open.length === 0 && view.round === targets.length) help = 'Final round';
  }

  return {
    title: halveItTitle(view.round),
    subtitle: halveItRulesSummary(g.settings),
    current: { ...ref(cur), value: String(view.totals[cur]) },
    aim: aimOf(view.target),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map(dartText),
      next: ts.next,
      total: open.length ? `+${points(open)}` : null,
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
    // The view is already past the turn, so the player's total includes it (halved or not).
    finishedTurn: ts.finishedTurn((turn, id) => ({
      player: { ...ref(id), value: String(view.totals[id]) },
      aim: aimOf(targetOf(turn[0].round)),
      form: formOf(id),
      darts: turn.map(dartText),
    })),
    finished: view.finished,
  };
}
