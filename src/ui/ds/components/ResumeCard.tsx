import { gameName, type GameKey } from '../../games'
import { Icon } from '../atoms'
import './layouts.css'

export function ResumeCard({ gameKey, players, onResume }: { gameKey: GameKey; players: string[]; onResume: () => void }) {
  return (
    <div className="rcard">
      <div className="rcard__text">
        <div className="rcard__title">{gameName(gameKey)}</div>
        <div className="rcard__players">{players.join(' · ')}</div>
      </div>
      <button type="button" className="rcard__fab" aria-label="Resume game" onClick={onResume}>
        <Icon name="play_arrow" />
      </button>
    </div>
  )
}
