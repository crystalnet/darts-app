import { useState, type ReactNode } from 'react'
import { Button } from '../atoms'
import { TopBar } from '../molecules'
import { ConfirmSheet } from '../components/ConfirmSheet'
import '../components/layouts.css'

type Props = {
  title: string
  /** rules line under the title */
  subtitle?: string
  /** shows the How to play button; the game renders the RulesSheet */
  onInfo?: () => void
  onBack: () => void
  onQuit: () => void
  status?: ReactNode | false
  main: ReactNode
  input: ReactNode
  onUndo: () => void
  canUndo: boolean
}

/** Game frame: no scrolling. Back top left, Quit (red, confirmed) top right, Undo directly below the input. */
export function GameLayout({ title, subtitle, onInfo, onBack, onQuit, status, main, input, onUndo, canUndo }: Props) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="game">
      <div className="game__bar">
        <TopBar
          title={title}
          subtitle={subtitle}
          onBack={onBack}
          onInfo={onInfo}
          action={
            <Button variant="danger-text" onClick={() => setConfirming(true)}>
              Quit
            </Button>
          }
        />
      </div>
      {status && <div className="game__status">{status}</div>}
      <div className="game__main">{main}</div>
      <div className="game__input">
        {input}
        <Button variant="tonal" icon="undo" block disabled={!canUndo} onClick={onUndo}>
          Undo
        </Button>
      </div>
      <ConfirmSheet
        open={confirming}
        title="Quit this game?"
        body="It is saved as abandoned."
        confirmLabel="Quit game"
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          onQuit()
        }}
      />
    </div>
  )
}
