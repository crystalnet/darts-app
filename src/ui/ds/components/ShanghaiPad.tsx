import type { Multiplier } from '../../../domain/types'
import './data.css'

type Props = { number: number; onDart: (m: Multiplier) => void; disabled?: boolean }

/** Input for Shanghai: only the round's number counts, so four keys: S, D, T of it and Miss. */
export function ShanghaiPad({ number, onDart, disabled }: Props) {
  const keys: [string, Multiplier][] = [
    [`S${number}`, 1],
    [`D${number}`, 2],
    [`T${number}`, 3],
    ['Miss', 0],
  ]
  return (
    <div className="shanghaipad">
      {keys.map(([label, m]) => (
        <button key={label} type="button" className="dartkey" disabled={disabled} onClick={() => onDart(m)}>
          {label}
        </button>
      ))}
    </div>
  )
}
