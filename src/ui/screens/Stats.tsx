import { useEffect, useState } from 'react'
import { api, AuthError } from '../../api/client'
import type { AtcRing, Player, PlayerStats } from '../../domain/types'
import { SectionHeading } from '../ds/atoms'
import { EmptyNote, Segmented, StatTile, TopBar } from '../ds/molecules'
import { BottomNav } from '../ds/components/BottomNav'
import { Chart } from '../ds/components/Chart'
import { DataTable, type Column } from '../ds/components/DataTable'
import { AppScreen } from '../ds/templates/AppScreen'
import type { Navigate } from '../nav'
import { cachedPlayers, loadPlayers } from '../playersCache'
import PlayerSelect from '../components/PlayerSelect'
import './stats.css'

const GAME_FILTERS = [
  { value: 'x01' as const, label: 'X01' },
  { value: 'atc' as const, label: 'Around the Clock' },
]

/** Table rows: 20..1 then the bull row (25 / Bull). */
const ROWS = [...Array.from({ length: 20 }, (_, i) => 20 - i), 25]

const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1))
const int = (n: number | null | undefined) => (n == null ? '–' : String(n))
const hitPct = (r: number | null) => (r == null ? '–' : `${Math.round(r * 100)}%`)
/** Chart label in the device's local date (UTC slicing shifts late games a day). */
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })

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

function X01Section({ stats }: { stats: PlayerStats['x01'] }) {
  const t = stats.totals
  return (
    <>
      {stats.games.length === 0 ? (
        <EmptyNote>No X01 games yet</EmptyNote>
      ) : (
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
      )}
    </>
  )
}

const RING_OPTIONS = [
  { value: 'any' as AtcRing, label: 'Any' },
  { value: 'double' as AtcRing, label: 'Doubles' },
  { value: 'triple' as AtcRing, label: 'Triples' },
]

function AtcSection({ all }: { all: PlayerStats['atc'] }) {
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
              color={values.map((v) => (v > mean ? '--bust' : '--primary'))}
            />
          )}
        </>
      )}
    </>
  )
}

export default function Stats({ navigate }: { navigate: Navigate }) {
  const [players, setPlayers] = useState<Player[]>(cachedPlayers)
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [game, setGame] = useState<'x01' | 'atc'>('x01')
  const [stats, setStats] = useState<PlayerStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    loadPlayers()
      .then((list) => {
        if (!live) return
        setPlayers(list)
        setPlayerId((cur) => cur ?? (list.find((p) => p.isMe) ?? list[0])?.id ?? null)
      })
      .catch((e) => {
        if (e instanceof AuthError) navigate({ name: 'login' })
      })
    return () => { live = false }
  }, [navigate])

  useEffect(() => {
    if (!playerId) return
    let live = true
    setStats(null)
    setError(null)
    api
      .stats(playerId)
      .then((s) => live && setStats(s))
      .catch((e) => {
        if (!live) return
        if (e instanceof AuthError) navigate({ name: 'login' })
        else setError(e instanceof TypeError ? 'Stats need a connection' : 'Could not load stats')
      })
    return () => { live = false }
  }, [playerId, navigate])

  return (
    <AppScreen top={<TopBar title="Stats" />} nav={<BottomNav active="stats" navigate={navigate} />}>
      <div className="stats__body">
        <PlayerSelect players={players} value={playerId} onChange={setPlayerId} />
        <Segmented label="Game" options={GAME_FILTERS} value={game} onChange={setGame} />
        {error && <EmptyNote>{error}</EmptyNote>}
        {!error && playerId && !stats && <EmptyNote loading>Loading…</EmptyNote>}
        {stats && (game === 'x01' ? <X01Section stats={stats.x01} /> : <AtcSection all={stats.atc} />)}
      </div>
    </AppScreen>
  )
}
