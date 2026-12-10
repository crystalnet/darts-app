import type { ReactNode } from 'react'

type Props = { title: string; meta?: ReactNode; trailing?: ReactNode; onClick?: () => void; selected?: boolean }

export function ListRow({ title, meta, trailing, onClick, selected }: Props) {
  const body = (
    <>
      <span className="list-row__text">
        <span className="list-row__title">{title}</span>
        {meta && <span className="list-row__meta">{meta}</span>}
      </span>
      {trailing && <span className="list-row__trailing">{trailing}</span>}
    </>
  )
  return onClick ? (
    <button type="button" className={`list-row${selected ? ' is-selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="list-row">{body}</div>
  )
}
