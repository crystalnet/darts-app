import type { ReactNode } from 'react'
import { Button } from '../atoms'
import './result.css'

type Props = {
  headline: string
  table: ReactNode
  onPlayAgain: () => void
  onHome: () => void
  onUndo: () => void
}

/** Result template body: headline, table, Undo in its usual spot, then the one main action. */
export function ResultPanel({ headline, table, onPlayAgain, onHome, onUndo }: Props) {
  return (
    <section className="ds-result">
      <h1 className="ds-result__headline">{headline}</h1>
      <div className="ds-result__table">{table}</div>
      <Button variant="tonal" icon="undo" block onClick={onUndo}>
        Undo last dart
      </Button>
      <div className="ds-result__actions">
        <Button variant="filled" size="xl" block onClick={onPlayAgain}>
          Play again
        </Button>
        <Button variant="text" block onClick={onHome}>
          Home
        </Button>
      </div>
    </section>
  )
}
