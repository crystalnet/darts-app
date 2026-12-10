import { useEffect, useState } from 'react'
import { api, AuthError } from '../../api/client'
import type { Player, PlayerStats } from '../../domain/types'
import { EmptyNote, TopBar } from '../ds/molecules'
import { BottomNav } from '../ds/components/BottomNav'
import { AppScreen } from '../ds/templates/AppScreen'
import type { GameKey } from '../games'
import type { Navigate } from '../nav'
import { cachedPlayers, loadPlayers } from '../playersCache'
import PlayerSelect from '../components/PlayerSelect'
import AtcSection from './stats/AtcSection'
import G121Section from './stats/G121Section'
import GamePicker from './stats/GamePicker'
import HalveItSection from './stats/HalveItSection'
import ShanghaiSection from './stats/ShanghaiSection'
import X01Section from './stats/X01Section'
import './stats.css'

export default function Stats({ navigate }: { navigate: Navigate }) {
  const [players, setPlayers] = useState<Player[]>(cachedPlayers)
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [game, setGame] = useState<GameKey>('x01')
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
        <GamePicker value={game} onChange={setGame} />
        {error && <EmptyNote>{error}</EmptyNote>}
        {!error && playerId && !stats && <EmptyNote loading>Loading…</EmptyNote>}
        {stats && game === 'x01' && <X01Section key={playerId} stats={stats.x01} />}
        {stats && game === 'atc' && <AtcSection key={playerId} all={stats.atc} />}
        {stats && game === '121' && <G121Section key={playerId} all={stats.g121} />}
        {stats && game === 'shanghai' && <ShanghaiSection key={playerId} stats={stats.shanghai} />}
        {stats && game === 'halveit' && <HalveItSection key={playerId} stats={stats.halveit} />}
      </div>
    </AppScreen>
  )
}
