import { SwitchVisual } from '../atoms/Switch'

/** The whole row is ONE switch control (label + visual); Space/Enter work natively. */
export function SettingRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (c: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="setting-row" onClick={() => onChange(!checked)}>
      <span className="setting-row__label">{label}</span>
      <SwitchVisual checked={checked} />
    </button>
  )
}
