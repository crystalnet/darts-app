import { useState } from 'react'
import type { G121LimitKey, PlayerStats } from '../../../domain/types'
import { EmptyNote, Segmented, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { day, fmt, hitPct, int } from './format'

const LIMIT_OPTIONS: { value: G121LimitKey; label: string }[] = [
  { value: '9', label: '9 darts' },
  { value: '12', label: '12 darts' },
  { value: '15', label: '15 darts' },
  { value: 'off', label: 'No limit' },
]

export default function G121Section({ all }: { all: PlayerStats['g121'] }) {
  // Start on the limit the player used most, so the first view is not empty.
  const [limit, setLimit] = useState<G121LimitKey>(
    () => LIMIT_OPTIONS.reduce((a, b) => (all[b.value].games.length > all[a.value].games.length ? b : a)).value,
  )
  const stats = all[limit]
  const checkedOut = stats.games.filter((g) => g.highestCheckout !== null)
  return (
    <>
      <Segmented label="Dart limit" options={LIMIT_OPTIONS} value={limit} onChange={setLimit} />
      {stats.games.length === 0 ? (
        <EmptyNote>No 121 games with this limit yet</EmptyNote>
      ) : (
        <>
          <div className="stats__tiles">
            <StatTile label="Highest checkout" value={int(stats.best)} best={stats.best != null} />
            <StatTile label="Success rate" value={hitPct(stats.successRate)} />
            <StatTile label="Darts / checkout" value={fmt(stats.avgDartsPerCheckout)} />
            <StatTile label="Games" value={stats.games.length} />
          </div>
          {checkedOut.length > 0 && (
            <Chart
              kind="line"
              label="Highest checkout per game"
              labels={checkedOut.map((g) => day(g.startedAt))}
              data={checkedOut.map((g) => g.highestCheckout as number)}
            />
          )}
        </>
      )}
    </>
  )
}
