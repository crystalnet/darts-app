import type { ReactNode } from 'react'
import { IconButton } from '../atoms'

/** large: screen title on Home (heading size instead of bar size). */
export function TopBar({ title, onBack, action, large }: { title: string; onBack?: () => void; action?: ReactNode; large?: boolean }) {
  return (
    <header className={`ds-topbar${large ? ' ds-topbar--large' : ''}`}>
      {/* no empty side column without a back button: the title starts at the normal left padding */}
      {onBack && (
        <div className="ds-topbar__side">
          <IconButton icon="arrow_back" label="Back" onClick={onBack} />
        </div>
      )}
      <h1 className="ds-topbar__title">{title}</h1>
      {action && <div className="ds-topbar__side ds-topbar__side--end">{action}</div>}
    </header>
  )
}
