import { useState } from 'react'
import type { Dart } from '../../../domain/types'
import { ModPills } from '../molecules'
import './data.css'

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1)

type Props = {
  onDart: (d: Dart) => void
  disabled?: boolean
  /** Shrink keys from --tap-key to --tap. Only for 6-player games that would otherwise scroll. */
  compact?: boolean
}

/** Multiplier pills + 1-20 grid + 25/Bull/Miss. Undo is not here: GameLayout owns it. */
export function DartInput({ onDart, disabled, compact }: Props) {
  const [mod, setMod] = useState<1 | 2 | 3>(1)

  const throwDart = (d: Dart) => {
    onDart(d)
    setMod(1)
  }
  const key = (label: string, dart: Dart, off = false) => (
    <button type="button" key={label} className="dartkey" disabled={disabled || off} onClick={() => throwDart(dart)}>
      {label}
    </button>
  )

  return (
    <div className={`dartinput${compact ? ' dartinput--compact' : ''}`}>
      <ModPills value={mod} onChange={setMod} disabled={disabled} />
      <div className="dartinput__grid">{NUMBERS.map((n) => key(String(n), { segment: n, multiplier: mod }))}</div>
      <div className="dartinput__row">
        {/* the bull has no treble; Double + 25 is the bull, like the old keypad */}
        {key('25', { segment: 25, multiplier: mod === 2 ? 2 : 1 }, mod === 3)}
        {key('Bull', { segment: 25, multiplier: 2 }, mod === 3)}
        {key('Miss', { segment: 0, multiplier: 0 })}
      </div>
    </div>
  )
}
