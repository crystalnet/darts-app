import type { ReactNode } from 'react'
import { IconButton } from '../atoms'

/** large: screen title on Home (heading size instead of bar size). */
export function TopBar({
  title,
  onBack,
  action,
  large,
  titleExtra,
}: {
  title: string
  onBack?: () => void
  action?: ReactNode
  large?: boolean
  /** small parts next to the title, e.g. the DI/DO badges in a game */
  titleExtra?: ReactNode
}) {
  return (
    <header className={`ds-topbar${large ? ' ds-topbar--large' : ''}`}>
      {/* no empty side column without a back button: the title starts at the normal left padding */}
      {onBack && (
        <div className="ds-topbar__side">
          <IconButton icon="arrow_back" label="Back" onClick={onBack} />
        </div>
      )}
      {titleExtra ? (
        <div className="ds-topbar__titlewrap">
          <h1 className="ds-topbar__title">{title}</h1>
          {titleExtra}
        </div>
      ) : (
        <h1 className="ds-topbar__title">{title}</h1>
      )}
      {action && <div className="ds-topbar__side ds-topbar__side--end">{action}</div>}
    </header>
  )
}
