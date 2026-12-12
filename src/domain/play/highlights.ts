import { derive121 } from '../game121';
import { hitsTarget } from '../halveIt';
import { atcRing } from '../game';
import { deriveX01 } from '../x01';
import type { CurrentGame } from '../../storage/localGame';
import type { GameEvent } from './events';
import { atcTurnKey } from './atc';
import { halveItTurnKey } from './halveIt';
import { isShanghai, shanghaiTurnKey } from './shanghai';
import { latestTurn } from './turns';
import { x01TurnKey } from './x01';

const highlight = (text: string, level: 'beginner' | 'advanced', playerId: string): GameEvent => ({
  kind: 'highlight', text, playerId, level, when: 'hold',
});

/**
 * The one highlight (the highest that applies) for the turn that the last dart of `after`
 * just ended, or null. The caller guarantees `after` is `before` plus exactly one dart.
 * Levels are fixed (spec section 5).
 */
export function highlightFor(before: CurrentGame, after: CurrentGame): GameEvent | null {
  if (before.type !== after.type) return null;
  switch (after.type) {
    case 'x01': {
      const ts = after.game.throws;
      const last = ts[ts.length - 1];
      const turn = latestTurn(ts, x01TurnKey);
      if (turn.some((t) => t.isBust)) return null; // a bust turn never counts
      const b = deriveX01((before as typeof after).game);
      const a = deriveX01(after.game);
      const checkout = a.leg > b.leg || (a.finished && !b.finished);
      if (last.dartNo !== 3 && !checkout) return null; // turn not over
      const points = turn.reduce((sum, t) => sum + t.score, 0);
      if (checkout && points >= 100) return highlight('Ton checkout', 'advanced', last.playerId);
      if (points === 180) return highlight('180', 'advanced', last.playerId);
      if (points >= 140) return highlight('Ton 40', 'advanced', last.playerId);
      if (points >= 100) return highlight('Ton', 'beginner', last.playerId);
      return null;
    }
    case '121': {
      const last = after.game.throws[after.game.throws.length - 1];
      const who = last.playerId;
      const checkedOut = derive121(after.game).roundsWon[who] > derive121((before as typeof after).game).roundsWon[who];
      if (!checkedOut) return null;
      if (last.turn === 1) return highlight('One-turn checkout', 'advanced', who);
      if (last.turn === 2) return highlight('Quick checkout', 'beginner', who);
      return null;
    }
    case 'atc': {
      const ts = after.game.throws;
      const last = ts[ts.length - 1];
      const turn = latestTurn(ts, atcTurnKey);
      // a finishing turn of fewer than 3 darts never qualifies
      if (turn.length !== 3 || !turn.every((t) => t.hit)) return null;
      const ring = atcRing(after.game.settings);
      return highlight('3 in a row', ring === 'any' ? 'beginner' : 'advanced', last.playerId);
    }
    case 'shanghai': {
      const ts = after.game.throws;
      const last = ts[ts.length - 1];
      const turn = latestTurn(ts, shanghaiTurnKey);
      if (turn.length !== 3 || !turn.every((t) => t.multiplier > 0)) return null;
      if (isShanghai(turn)) return null; // the Shanghai success already says it
      return highlight('3 on target', 'beginner', last.playerId);
    }
    case 'halveit': {
      const ts = after.game.throws;
      const last = ts[ts.length - 1];
      const turn = latestTurn(ts, halveItTurnKey);
      const target = after.game.settings.targets[last.round - 1];
      if (turn.length !== 3 || !turn.every((t) => hitsTarget(target, t.dart))) return null;
      return highlight('3 on target', target.kind === 'number' ? 'beginner' : 'advanced', last.playerId);
    }
  }
}
