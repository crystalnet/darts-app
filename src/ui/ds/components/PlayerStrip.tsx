import { Badge } from '../atoms'
import './playerStrip.css'

export type StripItem = {
  id: string
  name: string
  /** the figure that matters in this game, e.g. the current target */
  value: string | number
  current?: boolean
  /** gets the "next" badge */
  next?: boolean
}

/** One row of tappable players, equal widths so six fit on a phone. Current player filled; a tap opens details. */
export function PlayerStrip({ items, onSelect }: { items: StripItem[]; onSelect: (id: string) => void }) {
  return (
    <div className="pstrip">
      {items.map((it) => (
        <button
          type="button"
          key={it.id}
          className="pstrip__item"
          aria-label={`${it.name} ${it.value}`}
          aria-current={it.current ? 'true' : undefined}
          onClick={() => onSelect(it.id)}
        >
          {it.next && <Badge tone="primary">next</Badge>}
          <span className="pstrip__name">{it.name}</span>
          <span className="pstrip__value">{it.value}</span>
        </button>
      ))}
    </div>
  )
}
