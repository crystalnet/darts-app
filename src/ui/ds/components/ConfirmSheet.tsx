import { Button } from '../atoms'
import { Sheet } from './Sheet'

type Props = {
  open: boolean
  title: string
  body?: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  destructive?: boolean
}

/** Replaces window.confirm. Destructive confirm is a filled error-coloured button. */
export function ConfirmSheet({ open, title, body, confirmLabel, onConfirm, onCancel, destructive }: Props) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      {body && <p className="sheet__body">{body}</p>}
      <div className="sheet__actions">
        <Button variant="text" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={destructive ? 'danger' : 'filled'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
