import type { X01Game, X01View } from '../../../domain/types';
import { BigNumber } from '../atoms';
import { DartChip } from '../molecules';
import { PlayerStrip } from './PlayerStrip';
import './scoreboard.css';

interface Props {
  game: X01Game;
  view: X01View;
  nameOf: (id: string) => string;
  /** player whose card flashes red (the one who just busted) */
  bustPlayerId: string | null;
  /** 3-dart average per player this game; null = no dart yet. Hidden by a container query when space runs out. */
  avg?: Record<string, number | null>;
  /** tapping a player opens their details */
  onSelect?: (id: string) => void;
}

/**
 * X01 players. Two players: two cards side by side. Three to six: the current
 * player in one big card, the others in a PlayerStrip in turn order (first = next).
 */
export function Scoreboard({ game, view, nameOf, bustPlayerId, avg, onSelect }: Props) {
  const ids = game.playerIds;
  const multiLeg = game.settings.legsToWin > 1;
  const legs = (id: string) => `Legs ${view.legsWon[id]}${multiLeg ? `/${game.settings.legsToWin}` : ''}`;
  const flash = (id: string) => (id === bustPlayerId ? ' is-bust' : '');
  const avgLine = (id: string) =>
    avg && <span className="scoreboard__avg">Avg {avg[id] == null ? '–' : avg[id]!.toFixed(1)}</span>;
  const label = (id: string) => `${nameOf(id)} ${view.remaining[id]}`;

  const card = (id: string) => {
    const current = id === view.currentPlayerId && !view.finished;
    // with double in, a player is in once their remaining dropped below the start
    const needsIn = current && game.settings.doubleIn && view.remaining[id] === game.settings.start;
    return (
      <button
        type="button"
        key={id}
        aria-label={label(id)}
        onClick={() => onSelect?.(id)}
        className={`scoreboard__card${current ? ' is-current is-current-card' : ''}${flash(id)}`}
        aria-current={current ? 'true' : undefined}
      >
        <span className="scoreboard__name">{nameOf(id)}</span>
        <span data-testid={`remaining-${id}`}>
          <BigNumber value={view.remaining[id]} size="huge" />
        </span>
        {avgLine(id)}
        {multiLeg && <span className="scoreboard__legs">{legs(id)}</span>}
        {needsIn && <span className="scoreboard__legs">Needs double in</span>}
        {/* fixed-height slot so the card does not jump when the first dart lands */}
        <span className="scoreboard__chips">
          {current && view.turnDarts.map((d, i) => <DartChip key={i} dart={d} />)}
        </span>
      </button>
    );
  };

  if (ids.length <= 2) return <div className="scoreboard scoreboard--duo">{ids.map(card)}</div>;

  // others in turn order after the current player
  const at = Math.max(0, ids.indexOf(view.currentPlayerId));
  const others = [...ids.slice(at + 1), ...ids.slice(0, at)];
  return (
    <div className="scoreboard scoreboard--multi">
      {card(view.currentPlayerId)}
      <PlayerStrip
        items={others.map((id, i) => ({
          id,
          name: nameOf(id),
          value: view.remaining[id],
          sub: avg ? `Avg ${avg[id] == null ? '–' : avg[id]!.toFixed(1)}` : undefined,
          label: avg && avg[id] != null ? `${nameOf(id)} ${view.remaining[id]}, average ${avg[id]!.toFixed(1)}` : undefined,
          next: i === 0,
          flash: id === bustPlayerId,
        }))}
        onSelect={(id) => onSelect?.(id)}
      />
    </div>
  );
}
