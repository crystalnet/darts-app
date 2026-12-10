import type { ReactNode } from 'react'
import '../components/layouts.css'

type Props = { top?: ReactNode; children: ReactNode; bottomAction?: ReactNode; nav?: ReactNode; backdrop?: ReactNode; center?: boolean }

/** Page frame: content scrolls, bottomAction sits fixed above nav, content centred at --content-max. */
export function AppScreen({ top, children, bottomAction, nav, backdrop, center }: Props) {
  return (
    <div className="app-screen">
      {backdrop && (
        <div className="app-screen__backdrop" aria-hidden="true">
          {backdrop}
        </div>
      )}
      {top && <div className="app-screen__top">{top}</div>}
      <main className={`app-screen__body${center ? ' app-screen__body--center' : ''}`}>{children}</main>
      {bottomAction && <div className="app-screen__bottom">{bottomAction}</div>}
      {nav && <div className="app-screen__nav">{nav}</div>}
    </div>
  )
}
