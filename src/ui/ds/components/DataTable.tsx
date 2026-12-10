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
}

/** The only place a real <table> is allowed. */
export function DataTable<R>({ columns, rows, rowKey, highlightRow, compact, caption }: Props<R>) {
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
            <tr key={rowKey(r)} className={highlightRow?.(r) ? 'is-current datatable__row--current' : undefined}>
              {columns.map((c) => (
                <td key={c.key} className={`datatable__cell datatable__cell--${c.align ?? 'start'}`}>
                  {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
