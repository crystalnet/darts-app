import { useState } from 'react'
import type { AtcRing, PlayerStats } from '../../../domain/types'
import { SectionHeading } from '../../ds/atoms'
import { EmptyNote, Segmented, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { day, hitPct, int } from './format'

const RING_OPTIONS = [
  { value: 'any' as AtcRing, label: 'Any' },
  { value: 'double' as AtcRing, label: 'Doubles' },
  { value: 'triple' as AtcRing, label: 'Triples' },
]

export default function AtcSection({ all }: { all: PlayerStats['atc'] }) {
  const [ring, setRing] = useState<AtcRing>('any')
  const stats = all[ring]
  const done = stats.games.filter((g) => g.totalDarts !== null)
  const targets = Object.keys(stats.avgDartsPerTarget).map(Number).sort((a, b) => a - b)
  const values = targets.map((t) => stats.avgDartsPerTarget[t])
  const mean = values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0
  return (
    <>
      <Segmented label="Hit counts in" options={RING_OPTIONS} value={ring} onChange={setRing} />
      {stats.games.length === 0 ? (
        <EmptyNote>No ATC sessions yet</EmptyNote>
      ) : (
        <>
          <div className="stats__tiles">
            <StatTile label="Best (darts)" value={int(stats.best)} best={stats.best != null} />
            <StatTile label="Sessions" value={stats.games.length} />
          </div>
          <SectionHeading>Hit rate by dart of the turn</SectionHeading>
          <div className="stats__tiles stats__tiles--3">
            {(['1st', '2nd', '3rd'] as const).map((n, i) => (
              <StatTile key={n} label={`${n} dart`} value={hitPct(stats.hitRateByDart[i])} />
            ))}
          </div>
          {done.length > 0 && (
            <Chart
              kind="line"
              label="Total darts per completed session"
              labels={done.map((g) => day(g.startedAt))}
              data={done.map((g) => g.totalDarts as number)}
            />
          )}
          {targets.length > 0 && (
            <Chart
              kind="bar"
              label="Avg darts per target"
              labels={targets.map((t) => (t === 25 ? 'Bull' : String(t)))}
              data={values.map((v) => Math.round(v * 10) / 10)}
              // Targets that cost more darts than the player's mean stand out in red.
              color={values.map((v) => (v > mean ? '--penalty' : '--primary'))}
            />
          )}
        </>
      )}
    </>
  )
}
