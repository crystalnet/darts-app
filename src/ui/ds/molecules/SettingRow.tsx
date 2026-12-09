import { Switch } from '../atoms'

/** The whole row is the tap target; the Switch is its visual. */
export function SettingRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (c: boolean) => void }) {
  return (
    <div className="setting-row" onClick={() => onChange(!checked)}>
      <span className="setting-row__label">{label}</span>
      {/* stop propagation so a Switch click doesn't toggle twice via the row */}
      <span onClick={(e) => e.stopPropagation()}>
        <Switch checked={checked} onChange={onChange} label={label} />
      </span>
    </div>
  )
}
