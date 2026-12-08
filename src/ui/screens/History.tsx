import { useEffect, useState } from 'react'
import { api, AuthError } from '../../api/client'
import type { GameSummary, Player } from '../../domain/types'
import type { Navigate } from '../nav'
import { cachedPlayers, loadPlayers } from '../playersCache'
import '../styles/stats.css'

const when = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export default function History({ navigate }: { navigate: Navigate }) {
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [players, setPlayers] = useState<Player[]>(cachedPlayers)
  const [error, setError] = useState<string | null>(null)

  const fail = (e: unknown, fallback: string) => {
    if (e instanceof AuthError) navigate({ name: 'login' })
    else setError(e instanceof TypeError ? 'History needs a connection' : fallback)
  }

  useEffect(() => {
    let live = true
    api
      .games()
      .then((list) => live && setGames([...list].sort((a, b) => b.startedAt.localeCompare(a.startedAt))))
      .catch((e) => live && fail(e, 'Could not load history'))
    loadPlayers()
      .then((list) => live && setPlayers(list))
      .catch(() => {})
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const name = (id: string) => players.find((p) => p.id === id)?.name ?? 'Unknown'

  const remove = async (g: GameSummary) => {
    if (!window.confirm('Delete this game? This also removes it from stats.')) return
    try {
      await api.deleteGame(g.id)
      setGames((cur) => cur && cur.filter((x) => x.id !== g.id))
    } catch (e) {
      fail(e, 'Could not delete game')
    }
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>History</h1>
      </header>
      {error && <p className="stats__note">{error}</p>}
      {!error && !games && <p className="stats__note">Loading…</p>}
      {games && games.length === 0 && <p className="stats__note">No games yet</p>}
      {games && (
        <ul className="list">
          {games.map((g) => (
            <li key={g.id} className="list__row history__row">
              <div className="history__main">
                <div className="history__meta">
                  <span className="history__badge">{g.type === 'x01' ? 'X01' : 'ATC'}</span>
                  {g.status === 'abandoned' && <span className="history__badge history__badge--abandoned">abandoned</span>}
                  <span>{when(g.startedAt)}</span>
                </div>
                <span>{g.playerIds.map(name).join(' vs ')}</span>
                {g.winnerPlayerId && <span className="history__winner">Winner: {name(g.winnerPlayerId)}</span>}
                {!g.winnerPlayerId && g.tiedPlayerIds && g.tiedPlayerIds.length > 0 && (
                  <span className="history__winner">Tie: {g.tiedPlayerIds.map(name).join(', ')}</span>
                )}
              </div>
              <button className="btn btn--danger" aria-label="Delete game" onClick={() => remove(g)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
