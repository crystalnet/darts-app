import type { ReactNode } from 'react'
import { IconButton } from '../atoms'

export function TopBar({ title, onBack, action }: { title: string; onBack?: () => void; action?: ReactNode }) {
  return (
    <header className="ds-topbar">
      <div className="ds-topbar__side">{onBack && <IconButton icon="arrow_back" label="Back" onClick={onBack} />}</div>
      <h1 className="ds-topbar__title">{title}</h1>
      <div className="ds-topbar__side ds-topbar__side--end">{action}</div>
    </header>
  )
}
