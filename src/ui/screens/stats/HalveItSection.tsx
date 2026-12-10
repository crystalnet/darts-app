import type { PlayerStats } from '../../../domain/types'
import { SectionHeading } from '../../ds/atoms'
import { EmptyNote, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { day, int } from './format'

export default function HalveItSection({ stats }: { stats: PlayerStats['halveit'] }) {
  if (stats.games.length === 0) return <EmptyNote>No Halve-It games yet</EmptyNote>
  const rates = stats.hitRateByRound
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
        labels={rates.map((_, i) => `R${i + 1}`)}
        data={rates.map((r) => (r == null ? 0 : Math.round(r * 100)))}
      />
    </>
  )
}
