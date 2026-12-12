import { derive121 } from '../game121';
import { deriveAtc } from '../atc';
import { deriveHalveIt } from '../halveIt';
import { deriveShanghai } from '../shanghai';
import { deriveX01 } from '../x01';
import type { CurrentGame } from '../../storage/localGame';
import { highlightFor } from './highlights';
import type { NameOf } from './model';

/** Something worth telling the player about after a dart. 'problem' is raised by the session, never here. */
export type GameEvent = {
  kind: 'penalty' | 'success' | 'highlight' | 'info' | 'problem';
  text: string;
  playerId: string | null;
  level?: 'beginner' | 'advanced';
  /** 'hold' shows during the turn hold; 'after' shows once the next turn has begun */
  when: 'hold' | 'after';
};

const hold = (kind: GameEvent['kind'], text: string, playerId: string): GameEvent => ({ kind, text, playerId, when: 'hold' });
const after = (text: string, playerId: string): GameEvent => ({ kind: 'info', text, playerId, when: 'after' });

/**
 * Events caused by the one dart that turned `before` into `after`. Anything else
 * (undo, reload, same state, several darts at once) yields none.
 */
export function eventsFor(before: CurrentGame, afterGame: CurrentGame, nameOf: NameOf): GameEvent[] {
  if (before.type !== afterGame.type) return [];
  if (afterGame.game.throws.length !== before.game.throws.length + 1) return [];
  const events = gameEvents(before, afterGame, nameOf);
  const highlight = highlightFor(before, afterGame);
  return highlight ? [...events, highlight] : events;
}

function gameEvents(before: CurrentGame, afterGame: CurrentGame, nameOf: NameOf): GameEvent[] {
  const who = afterGame.game.throws[afterGame.game.throws.length - 1].playerId;

  switch (afterGame.type) {
    case 'x01': {
      const b = deriveX01((before as typeof afterGame).game);
      const a = deriveX01(afterGame.game);
      const out: GameEvent[] = [];
      if (afterGame.game.throws[afterGame.game.throws.length - 1].isBust) out.push(hold('penalty', 'Bust', who));
      if (a.leg > b.leg || (a.finished && !b.finished)) {
        out.push(hold('success', 'Leg won', who));
        if (!a.finished) out.push(after(`${nameOf(a.currentPlayerId)} starts leg ${a.leg}`, a.currentPlayerId));
      }
      return out;
    }
    case '121': {
      const b = derive121((before as typeof afterGame).game);
      const a = derive121(afterGame.game);
      const out: GameEvent[] = [];
      if (afterGame.game.throws[afterGame.game.throws.length - 1].isBust) out.push(hold('penalty', 'Bust', who));
      if (a.round > b.round || (a.finished && !b.finished)) {
        out.push(
          a.roundsWon[who] > b.roundsWon[who] ? hold('success', 'Checkout', who) : hold('info', 'No checkout', who),
        );
        if (!a.finished) out.push(after(`${nameOf(a.currentPlayerId)} starts round ${a.round}`, a.currentPlayerId));
      }
      return out;
    }
    case 'atc': {
      const b = deriveAtc((before as typeof afterGame).game);
      const a = deriveAtc(afterGame.game);
      return Object.keys(a.target)
        .filter((id) => b.target[id] !== null && a.target[id] === null)
        .map((id) => hold('success', 'Finished', id));
    }
    case 'shanghai': {
      const b = deriveShanghai((before as typeof afterGame).game);
      const a = deriveShanghai(afterGame.game);
      return a.shanghaiBy && !b.shanghaiBy ? [hold('success', 'Shanghai', a.shanghaiBy)] : [];
    }
    case 'halveit': {
      const a = deriveHalveIt(afterGame.game);
      // dartNo 1 again means the dart just completed a turn
      return a.dartNo === 1 && a.lastTurnHalved === who ? [hold('penalty', 'Halved', who)] : [];
    }
  }
}

const PRIORITY: GameEvent['kind'][] = ['penalty', 'success', 'highlight', 'info'];

/** The one message to show during the turn hold: the most important hold event. */
export function holdEvent(events: GameEvent[]): GameEvent | null {
  const held = events.filter((e) => e.when === 'hold');
  const pick = (kind: GameEvent['kind']) => held.find((e) => e.kind === kind);
  const penalty = pick('penalty');
  if (penalty) return penalty;
  const success = pick('success');
  const highlight = pick('highlight');
  if (success && highlight) return { ...success, text: `${success.text}, ${highlight.text}` };
  for (const kind of PRIORITY) {
    const e = pick(kind);
    if (e) return e;
  }
  return null;
}
