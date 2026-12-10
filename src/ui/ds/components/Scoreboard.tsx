import type { X01Game, X01View } from '../../../domain/types';
import { Badge, BigNumber } from '../atoms';
import { DartChip } from '../molecules';
import './scoreboard.css';

interface Props {
  game: X01Game;
  view: X01View;
  nameOf: (id: string) => string;
  /** player whose card flashes red (the one who just busted) */
  bustPlayerId: string | null;
}

/**
 * X01 players. Two players: two cards side by side. Three to six: the current
 * player in one big card, the others in a strip in turn order (first = next).
 */
export function Scoreboard({ game, view, nameOf, bustPlayerId }: Props) {
  const ids = game.playerIds;
  const multiLeg = game.settings.legsToWin > 1;
  const legs = (id: string) => `Legs ${view.legsWon[id]}${multiLeg ? `/${game.settings.legsToWin}` : ''}`;
  const flash = (id: string) => (id === bustPlayerId ? ' is-bust' : '');

  const card = (id: string) => {
    const current = id === view.currentPlayerId && !view.finished;
    // with double in, a player is in once their remaining dropped below the start
    const needsIn = current && game.settings.doubleIn && view.remaining[id] === game.settings.start;
    return (
      <div
        key={id}
        className={`scoreboard__card${current ? ' is-current is-current-card' : ''}${flash(id)}`}
        aria-current={current ? 'true' : undefined}
      >
        <span className="scoreboard__name">{nameOf(id)}</span>
        <span data-testid={`remaining-${id}`}>
          <BigNumber value={view.remaining[id]} size="huge" />
        </span>
        {multiLeg && <span className="scoreboard__legs">{legs(id)}</span>}
        {needsIn && <span className="scoreboard__legs">Needs double in</span>}
        {/* fixed-height slot so the card does not jump when the first dart lands */}
        <span className="scoreboard__chips">
          {current && view.turnDarts.map((d, i) => <DartChip key={i} dart={d} />)}
        </span>
      </div>
    );
  };

  if (ids.length <= 2) return <div className="scoreboard scoreboard--duo">{ids.map(card)}</div>;

  // others in turn order after the current player
  const at = Math.max(0, ids.indexOf(view.currentPlayerId));
  const others = [...ids.slice(at + 1), ...ids.slice(0, at)];
  return (
    <div className="scoreboard scoreboard--multi">
      {card(view.currentPlayerId)}
      <div className="scoreboard__strip">
        {others.map((id, i) => (
          <div key={id} data-player={id} className={`scoreboard__mini${flash(id)}`}>
            {i === 0 && <Badge tone="primary">next</Badge>}
            <span className="scoreboard__name">{nameOf(id)}</span>
            <span className="scoreboard__mini-score" data-testid={`remaining-${id}`}>
              {view.remaining[id]}
            </span>
            {multiLeg && <span className="scoreboard__legs">{legs(id)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
