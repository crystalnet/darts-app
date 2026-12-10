import './data.css'

type Props = { onHit: () => void; onMiss: () => void; disabled?: boolean }

/** Two big text-only buttons; the colour carries the meaning, so no icons. */
export function HitMissPad({ onHit, onMiss, disabled }: Props) {
  return (
    <div className="hitmiss">
      <button type="button" className="hitmiss__btn hitmiss__btn--hit" disabled={disabled} onClick={onHit}>
        Hit
      </button>
      <button type="button" className="hitmiss__btn hitmiss__btn--miss" disabled={disabled} onClick={onMiss}>
        Miss
      </button>
    </div>
  )
}
