import type { PlayerStats } from '../../../domain/types'
import { SectionHeading } from '../../ds/atoms'
import { EmptyNote, StatTile } from '../../ds/molecules'
import { Chart } from '../../ds/components/Chart'
import { DataTable, type Column } from '../../ds/components/DataTable'
import { day, fmt, int } from './format'

/** Table rows: 20..1 then the bull row (25 / Bull). */
const ROWS = [...Array.from({ length: 20 }, (_, i) => 20 - i), 25]

type SegRow = { seg: string; s: number | string; d: number | string; t: number | string }
const SEGMENT_COLUMNS: Column<SegRow>[] = [
  { key: 'seg', label: 'Segment' },
  { key: 's', label: 'S', align: 'end' },
  { key: 'd', label: 'D', align: 'end' },
  { key: 't', label: 'T', align: 'end' },
]

function SegmentTable({ hits }: { hits: Record<string, number> }) {
  const n = (k: string) => hits[k] ?? 0
  const rows: SegRow[] = ROWS.map((r) => ({
    seg: r === 25 ? 'Bull' : String(r),
    s: n(String(r)),
    d: r === 25 ? n('Bull') : n(`D${r}`),
    t: r === 25 ? '–' : n(`T${r}`),
  }))
  return <DataTable columns={SEGMENT_COLUMNS} rows={rows} rowKey={(r) => r.seg} compact />
}

export default function X01Section({ stats }: { stats: PlayerStats['x01'] }) {
  const t = stats.totals
  if (stats.games.length === 0) return <EmptyNote>No X01 games yet</EmptyNote>
  return (
    <>
      <div className="stats__tiles">
        <StatTile label="3-dart avg" value={fmt(t.threeDartAvg)} />
        <StatTile label="First 9 avg" value={fmt(t.first9Avg)} />
        <StatTile label="Checkout %" value={t.checkoutPct == null ? '–' : `${fmt(t.checkoutPct)}%`} />
        <StatTile label="Highest checkout" value={int(t.highestCheckout)} best={!!t.highestCheckout} />
        <StatTile label="100+" value={int(t.c100)} />
        <StatTile label="140+" value={int(t.c140)} />
        <StatTile label="180" value={int(t.c180)} best={!!t.c180} />
        <StatTile label="Darts / leg" value={fmt(t.avgDartsPerLeg)} />
      </div>
      <Chart
        kind="line"
        label="3-dart average per game"
        labels={stats.games.map((g) => day(g.startedAt))}
        data={stats.games.map((g) => Math.round(g.threeDartAvg * 10) / 10)}
      />
      <SectionHeading>Segments hit</SectionHeading>
      <SegmentTable hits={stats.segmentHits} />
      <p className="stats__miss">Misses: {stats.segmentHits.Miss ?? 0}</p>
    </>
  )
}
