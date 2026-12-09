import type { ReactNode } from 'react'
import { IconButton } from '../atoms'

export function TopBar({ title, onBack, action }: { title: string; onBack?: () => void; action?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="topbar__side">{onBack && <IconButton icon="arrow_back" label="Back" onClick={onBack} />}</div>
      <h1 className="topbar__title">{title}</h1>
      <div className="topbar__side topbar__side--end">{action}</div>
    </header>
  )
}
