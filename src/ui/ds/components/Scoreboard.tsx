import { dartLabel } from '../../../domain/darts';
import './data.css';
import type { X01Game, X01View } from '../../../domain/types';

interface Props {
  game: X01Game;
  view: X01View;
  nameOf: (id: string) => string;
  /** player whose card flashes red (the one who just busted) */
  bustPlayerId: string | null;
}

/**
 * One card per player: remaining score, legs won, and the current turn's darts.
 * 1-2 players get the large layout; 3+ switch to a compact grid so everything
 * fits on screen without scrolling.
 */
export function Scoreboard({ game, view, nameOf, bustPlayerId }: Props) {
  const multiLeg = game.settings.legsToWin > 1;
  const layout = game.playerIds.length <= 2 ? 'scoreboard--big' : 'scoreboard--grid';
  return (
    <div className={`scoreboard ${layout}`}>
      {game.playerIds.map((id) => {
        const current = id === view.currentPlayerId && !view.finished;
        // with double in, a player is in once their remaining dropped below the start
        const needsIn = current && game.settings.doubleIn && view.remaining[id] === game.settings.start;
        return (
          <div
            key={id}
            className={`scoreboard__player${current ? ' is-current' : ''}${id === bustPlayerId ? ' is-bust' : ''}`}
            aria-current={current ? 'true' : undefined}
          >
            <span className="scoreboard__name">{nameOf(id)}</span>
            <span className="scoreboard__remaining" data-testid={`remaining-${id}`}>
              {view.remaining[id]}
            </span>
            {multiLeg && (
              <span className="scoreboard__legs">
                Legs {view.legsWon[id]}/{game.settings.legsToWin}
              </span>
            )}
            {needsIn && <span className="scoreboard__needs">Needs double in</span>}
            {current && (
              <span className="scoreboard__darts">
                {view.turnDarts.map((d, i) => (
                  <span key={i} className="scoreboard__dart">{dartLabel(d)}</span>
                ))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
