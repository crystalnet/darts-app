import { deriveAtc } from '../domain/atc';
import { atcToPayload, g121ToPayload, halveItToPayload, shanghaiToPayload, x01ToPayload } from '../domain/game';
import { derive121 } from '../domain/game121';
import { deriveHalveIt } from '../domain/halveIt';
import { deriveShanghai } from '../domain/shanghai';
import { deriveX01 } from '../domain/x01';
import type { CurrentGame } from '../storage/localGame';
import { enqueue } from '../storage/outbox';

/**
 * Queues a running game before it gets replaced: finished if it already has a
 * winner (result shown but not saved), abandoned otherwise. A game without any
 * dart is dropped. Returns false if storage failed (keep the old game then).
 */
export function finishCurrent(c: CurrentGame): boolean {
  if (c.game.throws.length === 0) return true;
  if (c.type === 'x01') {
    const { finished, winnerId } = deriveX01(c.game);
    return enqueue(
      finished && winnerId ? x01ToPayload(c.game, 'finished', winnerId) : x01ToPayload(c.game, 'abandoned', null),
    );
  }
  switch (c.type) {
    case 'atc':
      return enqueue(atcToPayload(c.game, deriveAtc(c.game).finished ? 'finished' : 'abandoned'));
    case '121':
      return enqueue(g121ToPayload(c.game, derive121(c.game).finished ? 'finished' : 'abandoned'));
    case 'shanghai':
      return enqueue(shanghaiToPayload(c.game, deriveShanghai(c.game).finished ? 'finished' : 'abandoned'));
    case 'halveit':
      return enqueue(halveItToPayload(c.game, deriveHalveIt(c.game).finished ? 'finished' : 'abandoned'));
  }
}
