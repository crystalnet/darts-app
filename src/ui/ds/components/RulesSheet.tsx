import { Button } from '../atoms'
import { Sheet } from './Sheet'

/** "How to play": the rules text of the running game (generated from its settings in src/domain/rules.ts). */
export function RulesSheet({ open, text, onClose }: { open: boolean; text: string; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How to play">
      <p className="sheet__body">{text}</p>
      <div className="sheet__actions">
        <Button variant="text" onClick={onClose}>
          Close
        </Button>
      </div>
    </Sheet>
  )
}
