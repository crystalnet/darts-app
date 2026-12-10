import { gameImageUrl, type GameMeta } from '../../games'
import { Badge } from '../atoms'
import './layouts.css'

/** Home game tile: photo fades in from the right, name only (no subtitle, no icon). */
export function GameCard({ meta, onClick, disabled }: { meta: GameMeta; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="gcard" onClick={onClick} disabled={disabled}>
      <img className="gcard__img" src={gameImageUrl(meta)} alt="" />
      <span className="gcard__shade" aria-hidden="true" />
      <span className="gcard__title">{meta.name}</span>
      {disabled && (
        <span className="gcard__soon">
          <Badge>Soon</Badge>
        </span>
      )}
    </button>
  )
}
