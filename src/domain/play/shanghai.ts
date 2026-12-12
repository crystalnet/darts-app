import { percent } from '../format';
import { deriveShanghai } from '../shanghai';
import type { ShanghaiGame, ShanghaiThrow } from '../shanghai';
import { shanghaiRulesSummary, shanghaiTitle } from '../rules';
import type { Aim, FinishedTurn, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { groupTurns, throwOrder } from './turns';

const LABELS = ['Miss', 'S', 'D', 'T'] as const;
const LETTERS = ['S', 'D', 'T'] as const;
const turnKey = (t: ShanghaiThrow) => `${t.round}:${t.playerId}`;
const dartText = (t: ShanghaiThrow) => LABELS[t.multiplier];
const aimOf = (round: number): Aim => ({ value: String(round), label: 'Target', size: 'huge' });
const points = (turn: ShanghaiThrow[]) => turn[0].round * turn.reduce((s, t) => s + t.multiplier, 0);
const isShanghai = (turn: ShanghaiThrow[]) => [1, 2, 3].every((m) => turn.some((t) => t.multiplier === m));
const turnTextOf = (turn: ShanghaiThrow[]): TurnText =>
  isShanghai(turn) ? { text: 'Shanghai', kind: 'success' } : { text: String(points(turn)), kind: 'normal' };

export function shanghaiToPlayModel(g: ShanghaiGame, nameOf: NameOf): PlayModel {
  const view = deriveShanghai(g);
  const ref = (id: string): PlayerRef => ({ id, name: nameOf(id) });
  const formOf = (id: string): Form => {
    const mine = g.throws.filter((t) => t.playerId === id);
    const hits = mine.filter((t) => t.multiplier > 0).length;
    return { label: 'Hit rate', value: percent(mine.length ? hits / mine.length : null) };
  };

  const turns = groupTurns(g.throws, turnKey);
  // The turn is over after 3 darts or on a Shanghai (which finishes the game); otherwise the last group is open.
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
      aim: aimOf(turn[0].round),
      form: formOf(turn[0].playerId),
      darts: turn.map(dartText),
      total: turnTextOf(turn),
    };
  }

  // Darts of the turn in progress (none once the turn ended).
  const open = ended ? [] : turns[turns.length - 1] ?? [];

  // A Shanghai needs a single, a double and a triple: hint the missing ones while they still fit in the darts left.
  let help: string | null = null;
  if (!view.finished) {
    const missing = LETTERS.filter((_, i) => !open.some((t) => t.multiplier === i + 1));
    if (open.length > 0 && missing.length <= 3 - open.length) help = `For a Shanghai: ${missing.join(', ')}`;
    else if (open.length === 0 && view.round === g.settings.rounds) help = 'Final round';
  }

  return {
    title: shanghaiTitle(view.round),
    subtitle: shanghaiRulesSummary(g.settings),
    current: ref(cur),
    aim: aimOf(view.round),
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
    aimSlot: { board: view.finished ? null : [{ n: view.round, ring: 'all' }], help },
    pad: { kind: 'numberRings', number: view.round },
    finishedTurn,
    finished: view.finished,
  };
}
