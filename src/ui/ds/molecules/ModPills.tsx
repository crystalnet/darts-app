const PILLS = [
  { m: 1, label: 'Single' },
  { m: 2, label: 'Double' },
  { m: 3, label: 'Triple' },
] as const

/** Three separate pills for the dart multiplier. */
export function ModPills({ value, onChange, disabled }: { value: 1 | 2 | 3; onChange: (m: 1 | 2 | 3) => void; disabled?: boolean }) {
  return (
    <div className="modpills">
      {PILLS.map((p) => (
        <button
          key={p.m}
          type="button"
          aria-pressed={value === p.m}
          disabled={disabled}
          className={`modpills__pill${value === p.m ? ' is-selected' : ''}`}
          onClick={() => onChange(p.m)}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
