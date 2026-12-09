import { Badge, BigNumber } from '../atoms'

export function StatTile({ label, value, best }: { label: string; value: number | string; best?: boolean }) {
  return (
    <div className="stat-tile">
      <div className="stat-tile__label">{label}</div>
      <BigNumber value={value} size="display" />
      {best && <Badge tone="best">Best</Badge>}
    </div>
  )
}
