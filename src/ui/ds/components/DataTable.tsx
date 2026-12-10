import type { ReactNode } from 'react'
import './data.css'

export type Column<R> = {
  key: string
  label: string
  align?: 'start' | 'end'
  render?: (r: R) => ReactNode
}

type Props<R> = {
  columns: Column<R>[]
  rows: R[]
  rowKey: (r: R) => string
  highlightRow?: (r: R) => boolean
  compact?: boolean
  caption?: string
  /** rows open something (e.g. a player sheet): the first cell becomes a button, a tap anywhere on the row counts */
  onRowClick?: (r: R) => void
}

/** The only place a real <table> is allowed. */
export function DataTable<R>({ columns, rows, rowKey, highlightRow, compact, caption, onRowClick }: Props<R>) {
  return (
    <div className="datatable__wrap">
      <table className={`datatable${compact ? ' datatable--compact' : ''}`}>
        {caption && <caption className="datatable__caption">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`datatable__cell datatable__cell--${c.align ?? 'start'}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={rowKey(r)}
              className={[highlightRow?.(r) && 'is-current datatable__row--current', onRowClick && 'datatable__row--click']
                .filter(Boolean)
                .join(' ') || undefined}
              onClick={onRowClick && (() => onRowClick(r))}
            >
              {columns.map((c, i) => {
                const content = c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '')
                // the button is the keyboard/AT affordance; its click bubbles to the row, so the handler runs once
                return (
                  <td
                    key={c.key}
                    className={`datatable__cell datatable__cell--${c.align ?? 'start'}${onRowClick && i === 0 ? ' datatable__cell--btn' : ''}`}
                  >
                    {onRowClick && i === 0 ? (
                      <button type="button" className="datatable__rowbtn">
                        {content}
                      </button>
                    ) : (
                      content
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
