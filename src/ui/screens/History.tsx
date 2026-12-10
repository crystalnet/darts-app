import { useEffect, useState } from 'react'
import { api, AuthError } from '../../api/client'
import type { GameSummary, Player } from '../../domain/types'
import { Badge, Button } from '../ds/atoms'
import { EmptyNote, ListRow, TopBar } from '../ds/molecules'
import { BottomNav } from '../ds/components/BottomNav'
import { ConfirmSheet } from '../ds/components/ConfirmSheet'
import { AppScreen } from '../ds/templates/AppScreen'
import { gameName } from '../games'
import type { Navigate } from '../nav'
import { cachedPlayers, loadPlayers } from '../playersCache'
import './stats.css'

const when = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export default function History({ navigate }: { navigate: Navigate }) {
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [players, setPlayers] = useState<Player[]>(cachedPlayers)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<GameSummary | null>(null)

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

  const confirmDelete = async () => {
    const g = pending
    setPending(null)
    if (!g) return
    try {
      await api.deleteGame(g.id)
      setGames((cur) => cur && cur.filter((x) => x.id !== g.id))
      setError(null)
    } catch (e) {
      fail(e, 'Could not delete game')
    }
  }

  return (
    <AppScreen top={<TopBar title="History" />} nav={<BottomNav active="history" navigate={navigate} />}>
      {error && <EmptyNote>{error}</EmptyNote>}
      {!error && !games && <EmptyNote loading>Loading…</EmptyNote>}
      {games && games.length === 0 && <EmptyNote>No games yet</EmptyNote>}
      {games && (
        <ul className="history__list">
          {games.map((g) => (
            <li key={g.id}>
              <ListRow
                title={gameName(g.type)}
                meta={
                  <span className="history__meta">
                    <span>{when(g.startedAt)}</span>
                    <span>{g.playerIds.map(name).join(' vs ')}</span>
                    {g.winnerPlayerId && <span className="history__winner">Winner: {name(g.winnerPlayerId)}</span>}
                    {!g.winnerPlayerId && g.tiedPlayerIds && g.tiedPlayerIds.length > 0 && (
                      <span className="history__winner">Tie: {g.tiedPlayerIds.map(name).join(', ')}</span>
                    )}
                  </span>
                }
                trailing={
                  <span className="history__trailing">
                    {g.status === 'abandoned' && <Badge>Abandoned</Badge>}
                    <Button variant="danger-text" aria-label="Delete game" onClick={() => setPending(g)}>
                      Delete
                    </Button>
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
      <ConfirmSheet
        open={pending !== null}
        title="Delete this game?"
        body="This also removes it from stats."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </AppScreen>
  )
}
