import { useState } from 'react'
import { Button, TextInput } from '../atoms'
import { Sheet } from './Sheet'

type Props = {
  open: boolean
  title: string
  initial: string
  onSave: (v: string) => Promise<void> | void
  onCancel: () => void
  error?: string
}

/** The only place in the app with a Save button. */
export function EditSheet({ open, title, initial, onSave, onCancel, error }: Props) {
  // The form is mounted only while open, so the field restarts from `initial` on each open.
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <EditForm initial={initial} onSave={onSave} onCancel={onCancel} error={error} label={title} />
    </Sheet>
  )
}

function EditForm({ initial, onSave, onCancel, error, label }: Omit<Props, 'open' | 'title'> & { label: string }) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await onSave(value)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <TextInput kind="text" label={label} value={value} onChange={setValue} error={error} />
      <div className="sheet__actions">
        <Button variant="text" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="filled" type="submit" disabled={busy}>
          Save
        </Button>
      </div>
    </form>
  )
}
