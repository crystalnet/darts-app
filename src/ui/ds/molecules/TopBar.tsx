import type { ReactNode } from 'react'
import { IconButton } from '../atoms'

/** large: screen title on Home (heading size instead of bar size). */
export function TopBar({
  title,
  subtitle,
  onBack,
  action,
  large,
  onInfo,
}: {
  title: string
  /** second, smaller line under the title (e.g. the rules of a game) */
  subtitle?: string
  onBack?: () => void
  action?: ReactNode
  large?: boolean
  /** shows an info button right of the title (How to play) */
  onInfo?: () => void
}) {
  return (
    <header className={`ds-topbar${large ? ' ds-topbar--large' : ''}`}>
      {/* no empty side column without a back button: the title starts at the normal left padding */}
      {onBack && (
        <div className="ds-topbar__side">
          <IconButton icon="arrow_back" label="Back" onClick={onBack} />
        </div>
      )}
      {subtitle ? (
        <div className="ds-topbar__titles">
          <h1 className="ds-topbar__title">{title}</h1>
          <p className="ds-topbar__subtitle">{subtitle}</p>
        </div>
      ) : (
        <h1 className="ds-topbar__title">{title}</h1>
      )}
      {onInfo && <IconButton icon="info" label="How to play" onClick={onInfo} />}
      {action && <div className="ds-topbar__side ds-topbar__side--end">{action}</div>}
    </header>
  )
}
