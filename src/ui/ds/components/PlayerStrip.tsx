import { Badge } from '../atoms'
import './playerStrip.css'

export type StripItem = {
  id: string
  name: string
  /** the figure that matters in this game, e.g. what is left or the current target */
  value: string | number
  /** second line under the value, e.g. "Avg 26.0" */
  sub?: string
  /** accessible name; defaults to name + value */
  label?: string
  current?: boolean
  /** gets the "Next" badge */
  next?: boolean
  /** bust state: the item flashes red */
  flash?: boolean
}

/**
 * One row of tappable players, equal widths so six fit on a phone. Every item has the same
 * four slots (name, value, sub, badge); empty slots keep their height so lines align across items.
 */
export function PlayerStrip({ items, onSelect }: { items: StripItem[]; onSelect: (id: string) => void }) {
  // the sub slot exists on all items or on none, so a strip without second lines stays compact
  const hasSub = items.some((it) => it.sub !== undefined)
  return (
    <div className="pstrip">
      {items.map((it) => (
        <button
          type="button"
          key={it.id}
          data-player={it.id}
          className={`pstrip__item${it.flash ? ' is-bust' : ''}`}
          aria-label={it.label ?? `${it.name} ${it.value}`}
          aria-current={it.current ? 'true' : undefined}
          onClick={() => onSelect(it.id)}
        >
          <span className="pstrip__name">{it.name}</span>
          <span className="pstrip__value">{it.value}</span>
          {hasSub && <span className="pstrip__sub">{it.sub}</span>}
          <span className="pstrip__badge">{it.next && <Badge tone="primary">Next</Badge>}</span>
        </button>
      ))}
    </div>
  )
}
