import { average } from '../format';
import { dartLabel } from '../darts';
import { suggestCheckout } from '../checkout';
import { derive121 } from '../game121';
import type { G121Game, G121Throw } from '../game121';
import { g121PlayerDetails } from '../playerDetail';
import { g121RulesSummary, g121Title } from '../rules';
import type { Aim, FinishedTurn, Form, NameOf, PlayModel, PlayerRef, TurnText } from './model';
import { routeSlot } from './checkout';
import { groupTurns, remainingAfter, throwOrder, turnText } from './turns';

const turnKey = (t: G121Throw) => `${t.round}:${t.playerId}:${t.turn}`;
const aimOf = (remaining: number): Aim => ({ value: String(remaining), label: 'Remaining', size: 'huge' });

export function g121ToPlayModel(g: G121Game, nameOf: NameOf): PlayModel {
  const view = derive121(g);
  const details = g121PlayerDetails(g);
  const multi = g.playerIds.length > 1;
  const limit = g.settings.dartLimit;
  const ref = (id: string): PlayerRef => ({ id, name: nameOf(id), ...(multi ? { won: view.roundsWon[id] } : {}) });
  // "n of N": rounds checked out of the finished rounds the player threw in; nothing before the first one.
  const formOf = (id: string): Form => {
    const rounds = details[id].rounds;
    return {
      label: 'Checkouts',
      value: rounds.length ? `${rounds.filter((r) => r.won).length} of ${rounds.length}` : average(null),
    };
  };

  const turns = groupTurns(g.throws, turnKey);
  // The turn is over once the cursor moved on (or the game ended); otherwise the last group is still open.
  const ended = g.throws.length > 0 && (view.finished || view.dartNo === 1);
  const completed = ended ? turns : turns.slice(0, -1);
  const lastTurnOf = (id: string): TurnText | null => {
    const mine = completed.filter((t) => t[0].playerId === id);
    return mine.length ? turnText(mine[mine.length - 1], 'Checkout') : null;
  };

  const cur = view.currentPlayerId;
  const roundDartsLeft = limit === null ? null : limit - view.dartsThisRound[cur];

  let finishedTurn: FinishedTurn | null = null;
  if (ended) {
    const turn = turns[turns.length - 1];
    const id = turn[0].playerId;
    finishedTurn = {
      key: turnKey(turn[0]),
      player: ref(id),
      aim: aimOf(remainingAfter(turn)),
      form: formOf(id),
      darts: turn.map((t) => dartLabel(t.dart)),
      total: turnText(turn, 'Checkout'),
    };
  }

  // Darts of the turn in progress (none once the turn ended).
  const open = ended ? [] : turns[turns.length - 1] ?? [];

  // Route length is bounded by the turn and, with a dart limit, by the round (121 is always double out).
  const turnLeft = 4 - view.dartNo;
  const dartsLeft = Math.min(turnLeft, roundDartsLeft ?? turnLeft);
  const remaining = view.remaining[cur];
  const route =
    !view.finished && remaining <= 170 && dartsLeft >= 1
      ? suggestCheckout(remaining, dartsLeft as 1 | 2 | 3, true)
      : null;

  const summary = g121RulesSummary(g.settings);
  return {
    title: g121Title(view.round, multi),
    subtitle: multi ? summary : `Round ${view.round} of ${g.settings.soloRounds} · ${summary}`,
    current: ref(cur),
    aim: aimOf(remaining),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map((t) => dartLabel(t.dart)),
      next: view.finished ? null : ((view.dartNo - 1) as 0 | 1 | 2),
      total: open.length ? String(open.reduce((s, t) => s + t.score, 0)) : null,
      roundDartsLeft,
    },
    lastTurn: lastTurnOf(cur),
    others: throwOrder(g.playerIds, cur).map((id) => ({
      ...ref(id),
      value: String(view.remaining[id]),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: routeSlot(route),
    pad: { kind: 'full' },
    finishedTurn,
    finished: view.finished,
  };
}
