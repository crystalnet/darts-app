import type { KeyboardEvent } from 'react'

type Props<T extends string | number> = {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}

/** 2–5 choices. Selected = tonal fill (no checkmark). Roving tabindex; arrows move and select. */
export function Segmented<T extends string | number>({ options, value, onChange, label }: Props<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = options.findIndex((o) => o.value === value)
    const next = options[(i + step + options.length) % options.length]
    onChange(next.value)
    // Focus follows selection; the new radio is rendered after the parent updates.
    const radios = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')
    radios[(i + step + options.length) % options.length]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className="segmented" onKeyDown={onKeyDown}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={`segmented__opt${selected ? ' is-selected' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
