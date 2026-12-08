import { useEffect, useState } from 'react'
import { api, AuthError } from '../../api/client'
import type { Player, PlayerStats } from '../../domain/types'
import TrendChart from '../components/TrendChart'
import type { Navigate } from '../nav'
import { cachedPlayers, loadPlayers } from '../playersCache'
import '../styles/stats.css'

const ACCENT = '#1fa35c'
const DANGER = '#e5484d'
/** Table rows: 20..1 then the bull row (25 / Bull). */
const ROWS = [...Array.from({ length: 20 }, (_, i) => 20 - i), 25]

const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1))
const int = (n: number | null | undefined) => (n == null ? '–' : String(n))
const hitPct = (r: number | null) => (r == null ? '–' : `${Math.round(r * 100)}%`)
/** Chart label in the device's local date (UTC slicing shifts late games a day). */
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })

function Tile({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className={`stats__tile${gold ? ' stats__tile--gold' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function SegmentTable({ hits }: { hits: Record<string, number> }) {
  const n = (k: string) => hits[k] ?? 0
  return (
    <table className="stats__table">
      <thead>
        <tr><th>Segment</th><th>S</th><th>D</th><th>T</th></tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r}>
            <td>{r === 25 ? 'Bull' : r}</td>
            <td>{n(String(r))}</td>
            <td>{r === 25 ? n('Bull') : n(`D${r}`)}</td>
            <td>{r === 25 ? '–' : n(`T${r}`)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function X01Section({ stats }: { stats: PlayerStats['x01'] }) {
  const t = stats.totals
  return (
    <>
      <h2 className="stats__section">X01</h2>
      {stats.games.length === 0 ? (
        <p className="stats__note">No X01 games yet</p>
      ) : (
        <>
          <div className="stats__tiles">
            <Tile label="3-dart avg" value={fmt(t.threeDartAvg)} />
            <Tile label="First 9 avg" value={fmt(t.first9Avg)} />
            <Tile label="Checkout %" value={t.checkoutPct == null ? '–' : `${fmt(t.checkoutPct)}%`} />
            <Tile label="Highest checkout" value={int(t.highestCheckout)} gold />
            <Tile label="100+" value={int(t.c100)} />
            <Tile label="140+" value={int(t.c140)} />
            <Tile label="180" value={int(t.c180)} gold />
            <Tile label="Darts / leg" value={fmt(t.avgDartsPerLeg)} />
          </div>
          <TrendChart
            kind="line"
            label="3-dart average per game"
            labels={stats.games.map((g) => day(g.startedAt))}
            data={stats.games.map((g) => Math.round(g.threeDartAvg * 10) / 10)}
          />
          <SegmentTable hits={stats.segmentHits} />
          <p className="stats__miss">Misses: {stats.segmentHits.Miss ?? 0}</p>
        </>
      )}
    </>
  )
}

function AtcSection({ stats }: { stats: PlayerStats['atc'] }) {
  const done = stats.games.filter((g) => g.totalDarts !== null)
  const targets = Object.keys(stats.avgDartsPerTarget).map(Number).sort((a, b) => a - b)
  const values = targets.map((t) => stats.avgDartsPerTarget[t])
  const mean = values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0
  return (
    <>
      <h2 className="stats__section">Around the Clock</h2>
      {stats.games.length === 0 ? (
        <p className="stats__note">No ATC sessions yet</p>
      ) : (
        <>
          <div className="stats__tiles">
            <Tile label="Best (darts)" value={int(stats.best)} gold />
            <Tile label="Sessions" value={String(stats.games.length)} />
          </div>
          <p className="stats__note">Hit rate by dart of the turn</p>
          <div className="stats__tiles stats__tiles--3">
            {(['1st', '2nd', '3rd'] as const).map((n, i) => (
              <Tile key={n} label={`${n} dart`} value={hitPct(stats.hitRateByDart[i])} />
            ))}
          </div>
          {done.length > 0 && (
            <TrendChart
              kind="line"
              label="Total darts per completed session"
              labels={done.map((g) => day(g.startedAt))}
              data={done.map((g) => g.totalDarts as number)}
            />
          )}
          {targets.length > 0 && (
            <TrendChart
              kind="bar"
              label="Avg darts per target"
              labels={targets.map((t) => (t === 25 ? 'Bull' : String(t)))}
              data={values.map((v) => Math.round(v * 10) / 10)}
              // Targets that cost more darts than the player's mean stand out in red.
              color={values.map((v) => (v > mean ? DANGER : ACCENT))}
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
    <main className="screen">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>Stats</h1>
      </header>
      <div className="stats__picker">
        {players.map((p) => (
          <button
            key={p.id}
            className={`btn stats__chip${p.id === playerId ? ' is-on' : ''}`}
            onClick={() => setPlayerId(p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      {error && <p className="stats__note">{error}</p>}
      {!error && playerId && !stats && <p className="stats__note">Loading…</p>}
      {stats && (
        <>
          <X01Section stats={stats.x01} />
          <AtcSection stats={stats.atc} />
        </>
      )}
    </main>
  )
}
