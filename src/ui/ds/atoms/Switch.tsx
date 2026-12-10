type Props = { checked: boolean; onChange: (checked: boolean) => void; label: string }

export function Switch({ checked, onChange, label }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <span className="switch__thumb" />
    </button>
  )
}

/** Non-interactive switch visual, for use inside another control (e.g. a whole-row switch). */
export function SwitchVisual({ checked }: { checked: boolean }) {
  return (
    <span className={`switch${checked ? ' switch--on' : ''}`} aria-hidden="true">
      <span className="switch__thumb" />
    </span>
  )
}
