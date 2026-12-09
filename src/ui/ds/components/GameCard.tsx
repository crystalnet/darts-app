import type { GameMeta } from '../../games'
import './layouts.css'

/** Home game tile: photo fades in from the right, name only (no subtitle, no icon). */
export function GameCard({ meta, onClick }: { meta: GameMeta; onClick?: () => void }) {
  return (
    <button type="button" className="gcard" onClick={onClick}>
      <img className="gcard__img" src={import.meta.env.BASE_URL + meta.image} alt="" />
      <span className="gcard__shade" aria-hidden="true" />
      <span className="gcard__title">{meta.name}</span>
    </button>
  )
}
