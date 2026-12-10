import type { PlayerStats } from '../../../domain/types'
import { EmptyNote, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { day, int } from './format'

export default function ShanghaiSection({ stats }: { stats: PlayerStats['shanghai'] }) {
  if (stats.games.length === 0) return <EmptyNote>No Shanghai games yet</EmptyNote>
  return (
    <>
      <div className="stats__tiles">
        <StatTile label="Best score" value={int(stats.best)} best={stats.best != null} />
        <StatTile label="Shanghais" value={stats.shanghais} best={stats.shanghais > 0} />
        <StatTile label="Games" value={stats.games.length} />
      </div>
      <Chart
        kind="line"
        label="Score per game"
        labels={stats.games.map((g) => day(g.startedAt))}
        data={stats.games.map((g) => g.total)}
      />
    </>
  )
}
