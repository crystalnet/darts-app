import type { CurrentGame } from '../../storage/localGame';
import { atcToPlayModel } from './atc';
import { g121ToPlayModel } from './g121';
import { halveItToPlayModel } from './halveIt';
import type { NameOf, PlayModel } from './model';
import { shanghaiToPlayModel } from './shanghai';
import { x01ToPlayModel } from './x01';

export type * from './model';
export { eventsFor, holdEvent } from './events';
export type { GameEvent } from './events';

/** Turns whichever game is current into the model the Play screen renders. */
export function toPlayModel(c: CurrentGame, nameOf: NameOf): PlayModel {
  switch (c.type) {
    case 'x01':
      return x01ToPlayModel(c.game, nameOf);
    case '121':
      return g121ToPlayModel(c.game, nameOf);
    case 'atc':
      return atcToPlayModel(c.game, nameOf);
    case 'shanghai':
      return shanghaiToPlayModel(c.game, nameOf);
    case 'halveit':
      return halveItToPlayModel(c.game, nameOf);
  }
}
