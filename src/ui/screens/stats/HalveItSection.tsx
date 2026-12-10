import type { PlayerStats } from '../../../domain/types'
import { SectionHeading } from '../../ds/atoms'
import { EmptyNote, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { day, int } from './format'

export default function HalveItSection({ stats }: { stats: PlayerStats['halveit'] }) {
  if (stats.games.length === 0) return <EmptyNote>No Halve-It games yet</EmptyNote>
  // rounds nobody threw (null) are left out rather than plotted as 0%
  const rounds = stats.hitRateByRound.flatMap((r, i) => (r == null ? [] : [{ label: `R${i + 1}`, pct: Math.round(r * 100) }]))
  return (
    <>
      <div className="stats__tiles">
        <StatTile label="Best score" value={int(stats.best)} best={stats.best != null} />
        <StatTile label="Games" value={stats.games.length} />
      </div>
      <Chart
        kind="line"
        label="Score per game"
        labels={stats.games.map((g) => day(g.startedAt))}
        data={stats.games.map((g) => g.total)}
      />
      <SectionHeading>Hit rate by round</SectionHeading>
      <Chart
        kind="bar"
        label="Hit rate by round (%)"
        labels={rounds.map((r) => r.label)}
        data={rounds.map((r) => r.pct)}
      />
    </>
  )
}
