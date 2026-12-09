import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './sheet.css'

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode }

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], select, textarea, [tabindex]:not([tabindex="-1"])'

/** Bottom sheet over a scrim. Escape and scrim tap close; focus moves in on open and is restored on close. */
export function Sheet({ open, onClose, title, children }: Props) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  // Latest onClose without re-running the focus effect on every parent render.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Capture the opener during the render that opens the sheet: children's autoFocus runs at commit and would already have moved focus.
  const openerRef = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)
  if (open && !wasOpen.current) openerRef.current = document.activeElement as HTMLElement | null
  wasOpen.current = open
  // A scrim click only closes if the press also started on the scrim (a drag-select released over it must not).
  const pressedScrim = useRef(false)

  useEffect(() => {
    if (!open) return
    const opener = openerRef.current
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) {
      ;(dialog.querySelector<HTMLElement>(FOCUSABLE) ?? dialog).focus()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current()
      } else if (e.key === 'Tab' && dialog) {
        // Keep Tab inside the modal dialog.
        const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
        if (items.length === 0) return e.preventDefault()
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement as HTMLElement | null
        const inList = !!active && items.includes(active)
        if (e.shiftKey && (!inList || active === first)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (!inList || active === last)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div
      className="sheet-scrim"
      data-testid="sheet-scrim"
      onPointerDown={(e) => {
        pressedScrim.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedScrim.current) onClose()
        pressedScrim.current = false
      }}
    >
      <div
        ref={dialogRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="sheet__title">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}
