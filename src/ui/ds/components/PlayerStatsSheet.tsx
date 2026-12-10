import type { ReactNode } from 'react'
import type { Dart } from '../../../domain/types'
import { Badge, Button } from '../atoms'
import { DartChip } from '../molecules'
import { Sheet } from './Sheet'
import './playerStats.css'

export type StatFact = { label: string; value: string | number }
export type StatRow = {
  key: string
  /** left column, e.g. "Turn 3" or the target */
  label: string
  /** darts of the turn, shown as chips */
  chips?: Dart[]
  /** main figure of the row, e.g. the turn total */
  value?: string | number
  /** secondary figure, e.g. the score left */
  aside?: string | number
  bust?: boolean
}

type Props = {
  open: boolean
  onClose: () => void
  name: string
  facts: StatFact[]
  listTitle?: string
  rows: StatRow[]
  /** shown instead of the list when there are no rows */
  empty?: ReactNode
}

/** Read-only details of one player in a game: key facts, then a list (turns, targets, ...). Reusable by every game. */
export function PlayerStatsSheet({ open, onClose, name, facts, listTitle, rows, empty }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      <dl className="psheet__facts">
        {facts.map((f) => (
          <div key={f.label} className="psheet__fact">
            <dt className="psheet__label">{f.label}</dt>
            <dd className="psheet__value">{f.value}</dd>
          </div>
        ))}
      </dl>
      {listTitle && <h3 className="psheet__heading">{listTitle}</h3>}
      {rows.length === 0 ? (
        empty && <p className="psheet__empty">{empty}</p>
      ) : (
        <ol className="psheet__list">
          {rows.map((r) => (
            <li key={r.key} className={`psheet__row${r.bust ? ' psheet__row--bust' : ''}`}>
              <span className="psheet__rowlabel">{r.label}</span>
              {r.chips && (
                <span className="psheet__chips">
                  {r.chips.map((d, i) => (
                    <DartChip key={i} dart={d} />
                  ))}
                </span>
              )}
              {r.bust && <Badge>Bust</Badge>}
              {r.value !== undefined && <span className="psheet__rowvalue">{r.value}</span>}
              {r.aside !== undefined && <span className="psheet__aside">{r.aside}</span>}
            </li>
          ))}
        </ol>
      )}
      <div className="sheet__actions">
        <Button variant="text" onClick={onClose}>
          Close
        </Button>
      </div>
    </Sheet>
  )
}
