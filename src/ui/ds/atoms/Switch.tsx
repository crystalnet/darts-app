/** Non-interactive switch visual, for use inside another control (e.g. a whole-row switch). */
export function SwitchVisual({ checked }: { checked: boolean }) {
  return (
    <span className={`switch${checked ? ' switch--on' : ''}`} aria-hidden="true">
      <span className="switch__thumb" />
    </span>
  )
}
