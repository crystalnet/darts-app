import { atcPlayerDetail, shanghaiPlayerDetail, x01PlayerDetail } from '../../domain/playerDetail';
import type { ShanghaiGame } from '../../domain/shanghai';
import type { AtcGame, X01Game } from '../../domain/types';
import { PlayerStatsSheet } from '../ds/components/PlayerStatsSheet';

/** Details of one X01 player, read-only. Used from the game cards and the result table. */
export function X01PlayerSheet({ game, id, name, onClose }: { game: X01Game; id: string; name: string; onClose: () => void }) {
  const d = x01PlayerDetail(game, id);
  return (
    <PlayerStatsSheet
      open
      onClose={onClose}
      name={name}
      facts={[
        { label: 'Remaining', value: d.remaining },
        { label: '3-dart avg', value: d.threeDartAvg.toFixed(1) },
        { label: 'First 9 avg', value: d.first9Avg.toFixed(1) },
        { label: 'Highest turn', value: d.highestTurn },
        { label: 'Darts', value: d.dartsThrown },
        { label: 'Legs won', value: d.legsWon },
      ]}
      listTitle="Turns this leg"
      empty="No darts yet"
      rows={d.turns.map((t) => ({
        key: String(t.turn),
        label: `Turn ${t.turn}`,
        chips: t.darts,
        value: t.total,
        aside: t.left,
        bust: t.bust,
      }))}
    />
  );
}

const targetLabel = (t: number) => (t === 25 ? 'Bull' : String(t));

/** Details of one Around the Clock player, read-only. */
export function AtcPlayerSheet({ game, id, name, onClose }: { game: AtcGame; id: string; name: string; onClose: () => void }) {
  const d = atcPlayerDetail(game, id);
  return (
    <PlayerStatsSheet
      open
      onClose={onClose}
      name={name}
      facts={[
        { label: 'Target', value: d.target === null ? 'Done' : targetLabel(d.target) },
        { label: 'Hit rate', value: d.hitRate === null ? '–' : `${Math.round(d.hitRate * 100)}%` },
        { label: 'Darts', value: d.dartsThrown },
        { label: 'Turns', value: d.turns },
      ]}
      listTitle="Darts per target"
      empty="No darts yet"
      rows={d.perTarget.map((t) => ({
        key: String(t.target),
        label: targetLabel(t.target),
        value: t.darts,
        aside: t.done ? 'Hit' : 'Open',
      }))}
    />
  );
}

/** Details of one Shanghai player, read-only. */
export function ShanghaiPlayerSheet({ game, id, name, onClose }: { game: ShanghaiGame; id: string; name: string; onClose: () => void }) {
  const d = shanghaiPlayerDetail(game, id);
  return (
    <PlayerStatsSheet
      open
      onClose={onClose}
      name={name}
      facts={[
        { label: 'Total', value: d.total },
        { label: 'Shanghais', value: d.shanghais },
      ]}
      listTitle="Score per round"
      empty="No darts yet"
      rows={d.rounds.map((r) => ({ key: String(r.round), label: `Round ${r.round}`, value: r.score }))}
    />
  );
}
