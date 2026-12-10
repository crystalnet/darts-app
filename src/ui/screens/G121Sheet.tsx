import { g121PlayerDetail } from '../../domain/playerDetail';
import type { G121Game } from '../../domain/game121';
import { PlayerStatsSheet } from '../ds/components/PlayerStatsSheet';

/** Details of one 121 player, read-only. Used from the player strip and the result table. */
export function G121PlayerSheet({ game, id, name, onClose }: { game: G121Game; id: string; name: string; onClose: () => void }) {
  const d = g121PlayerDetail(game, id);
  return (
    <PlayerStatsSheet
      open
      onClose={onClose}
      name={name}
      facts={[
        { label: 'Target', value: d.target },
        { label: 'Rounds won', value: d.roundsWon },
        { label: 'Darts this round', value: d.dartsThisRound },
        { label: 'Highest checkout', value: d.highestCheckout ?? '–' },
      ]}
      listTitle="Rounds"
      empty="No rounds yet"
      rows={d.rounds.map((r) => ({
        key: String(r.round),
        label: `Round ${r.round} · ${r.target}`,
        value: `${r.darts} darts`,
        aside: r.won ? 'Checked out' : 'No checkout',
      }))}
    />
  );
}
