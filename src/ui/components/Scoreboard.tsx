import { dartLabel } from '../../domain/darts';
import type { X01Game, X01View } from '../../domain/types';

interface Props {
  game: X01Game;
  view: X01View;
  nameOf: (id: string) => string;
  bust: boolean;
}

/** One card per player: remaining score, legs won, and the current turn's darts. */
export default function Scoreboard({ game, view, nameOf, bust }: Props) {
  const multiLeg = game.settings.legsToWin > 1;
  return (
    <div className="scoreboard">
      {game.playerIds.map((id) => {
        const current = id === view.currentPlayerId && !view.finished;
        return (
          <div
            key={id}
            className={`scoreboard__player${current ? ' is-current' : ''}${current && bust ? ' is-bust' : ''}`}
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
